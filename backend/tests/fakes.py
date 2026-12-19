"""In-memory stand-ins for DynamoDB, SSM, Step Functions and Lambda, shared by the backend tests.

They understand only the expressions Kavach's functions use; anything else fails loudly.
"""
import copy
import importlib.util
import io
import json
import re
from pathlib import Path

from botocore.exceptions import ClientError

FUNCS = Path(__file__).resolve().parents[1] / "functions"


def load(name: str, folder: str):
    """Import backend/functions/<folder>/app.py under a unique module name."""
    spec = importlib.util.spec_from_file_location(name, FUNCS / folder / "app.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def client_error(code: str, op: str = "Op") -> ClientError:
    return ClientError({"Error": {"Code": code}}, op)


def _split_top(text: str, sep: str) -> list[str]:
    """Split on sep, ignoring separators inside parentheses."""
    parts, depth, cur, i = [], 0, "", 0
    while i < len(text):
        if text.startswith(sep, i) and depth == 0:
            parts.append(cur)
            cur, i = "", i + len(sep)
            continue
        ch = text[i]
        depth += ch == "("
        depth -= ch == ")"
        cur += ch
        i += 1
    parts.append(cur)
    return [p.strip() for p in parts if p.strip()]


def _reject_unused(names: dict, values: dict, *exprs) -> None:
    """DynamoDB refuses a request that passes a value or name its expressions don't use
    ("Value provided in ExpressionAttributeValues unused in expressions"). Do the same here."""
    used = " ".join(e for e in exprs if isinstance(e, str))
    for key in [*values, *names]:
        if not re.search(re.escape(key) + r"(?!\w)", used):
            raise client_error("ValidationException", "UpdateItem")


def _cond_attr(c):
    expr = c.get_expression()
    return expr["values"][0].name, expr["values"][1]


class FakeTable:
    def __init__(self, key, rows=()):
        self.key, self.rows = key, {r[key]: dict(r) for r in rows}

    # -- conditions
    def _check(self, row, cond, names, values):
        if not cond:
            return
        alternatives = _split_top(cond, " OR ")
        if len(alternatives) > 1:
            for alt in alternatives:
                try:
                    self._check(row, alt, names, values)
                    return
                except ClientError:
                    continue
            raise client_error("ConditionalCheckFailedException")
        for term in _split_top(cond, " AND "):
            m = re.fullmatch(r"attribute_(not_)?exists\((\S+)\)", term)
            if m:
                field = names.get(m.group(2), m.group(2))
                exists = row is not None and field in row
                if exists == bool(m.group(1)):
                    raise client_error("ConditionalCheckFailedException")
                continue
            m = re.fullmatch(r"(\S+) (=|<=) (:\w+)", term)
            if not m:
                raise NotImplementedError(term)
            field, op, val = names.get(m.group(1), m.group(1)), m.group(2), values[m.group(3)]
            have = None if row is None else row.get(field)
            ok = have == val if op == "=" else (have is not None and have <= val)
            if not ok:
                raise client_error("ConditionalCheckFailedException")

    # -- reads
    def get_item(self, Key):
        row = self.rows.get(Key[self.key])
        return {"Item": copy.deepcopy(row)} if row else {}

    def scan(self, FilterExpression=None, ProjectionExpression=None, **_):
        rows = list(self.rows.values())
        if FilterExpression is not None:
            field, value = _cond_attr(FilterExpression)
            rows = [r for r in rows if r.get(field) == value]
        return {"Items": [dict(r) for r in rows]}

    def query(self, IndexName, KeyConditionExpression, FilterExpression=None, **_):
        field, value = _cond_attr(KeyConditionExpression)
        rows = [r for r in self.rows.values() if r.get(field) == value]
        if FilterExpression is not None:
            f_field, f_value = _cond_attr(FilterExpression)
            rows = [r for r in rows if r.get(f_field) == f_value]
        return {"Items": [dict(r) for r in rows]}

    # -- writes
    def put_item(self, Item, ConditionExpression=None):
        self._check(self.rows.get(Item[self.key]), ConditionExpression, {}, {})
        self.rows[Item[self.key]] = dict(Item)

    def delete_item(self, Key):
        self.rows.pop(Key[self.key], None)

    def update_item(self, Key, UpdateExpression, ExpressionAttributeValues=None, ConditionExpression=None,
                    ExpressionAttributeNames=None, ReturnValues=None):
        names, values = ExpressionAttributeNames or {}, ExpressionAttributeValues or {}
        _reject_unused(names, values, UpdateExpression, ConditionExpression)
        row = self.rows.get(Key[self.key])
        self._check(row, ConditionExpression, names, values)
        if row is None:
            row = self.rows[Key[self.key]] = dict(Key)
        expr = " " + UpdateExpression.strip()  # so a REMOVE-only update splits like "SET ... REMOVE ..."
        set_part, _, remove_part = expr.partition(" REMOVE ")
        set_part = set_part.strip()
        for clause in (_split_top(set_part[len("SET "):], ",") if set_part else []):
            field, expr = (s.strip() for s in clause.split(" = ", 1))
            field = names.get(field, field)
            m = re.fullmatch(r"list_append\(if_not_exists\((\w+), (:\w+)\), (:\w+)\)", expr)
            if m:
                row[field] = row.get(m.group(1), values[m.group(2)]) + values[m.group(3)]
                continue
            m = re.fullmatch(r"if_not_exists\((\w+), (:\w+)\)", expr)
            row[field] = row.get(m.group(1), values[m.group(2)]) if m else values[expr]
        for field in _split_top(remove_part, ","):
            row.pop(names.get(field, field), None)
        return {"Attributes": dict(row)} if ReturnValues else {}


class FakeDdb:
    def __init__(self, tables: dict):
        self.tables = tables

    def Table(self, name):
        return self.tables[name]

    def batch_get_item(self, RequestItems):
        out = {}
        for name, req in RequestItems.items():
            t = self.tables[name]
            out[name] = [dict(t.rows[k[t.key]]) for k in req["Keys"] if k[t.key] in t.rows]
        return {"Responses": out, "UnprocessedKeys": {}}


class FakeSsm:
    def __init__(self, values: dict):
        self.values = values

    def get_parameters(self, Names, WithDecryption):
        return {"Parameters": [{"Name": n, "Value": self.values[n.rsplit("/", 1)[1]]}
                               for n in Names if n.rsplit("/", 1)[1] in self.values]}


class FakeSfn:
    def __init__(self, error: str | None = None):
        self.calls, self.error, self.started = [], error, {}

    def start_execution(self, stateMachineArn, name, input):
        if name in self.started:
            raise client_error("ExecutionAlreadyExists", "StartExecution")
        self.started[name] = json.loads(input)

    def send_task_success(self, taskToken, output):
        if self.error:
            raise client_error(self.error, "SendTaskSuccess")
        self.calls.append((taskToken, json.loads(output)))


class FakeLambda:
    """Invokes another function's handler in-process, as boto3's lambda.invoke would."""

    def __init__(self, handlers: dict):
        self.handlers, self.calls = handlers, []

    def invoke(self, FunctionName, Payload):
        event = json.loads(Payload)
        self.calls.append((FunctionName, event))
        out = self.handlers[FunctionName](event, None)
        return {"StatusCode": 200, "Payload": io.BytesIO(json.dumps(out).encode())}
