#!/usr/bin/env python3
"""
Regenerate docs/DATA_MODEL.md from prisma/schema.prisma.

    python3 scripts/generate-data-model.py

The first version of this script emitted column names, types and nullability
and nothing else. That is not a schema reference, and it actively misled a
reviewer: with no `@@unique` in the output you would conclude enrolment has
no uniqueness constraint (it does), and with `///` comments stripped you
would conclude `totp_recovery_codes` is a bare string array (the codes are
bcrypt-hashed, which only the comment says).

So this one carries everything that changes how a column behaves:

  * `///` documentation comments, on models and on fields
  * `@@unique` and `@@index`, which the old output dropped entirely
  * `@relation` targets with their `onDelete` / `onUpdate` actions
  * native types — `@db.Decimal(10, 2)` matters on a money column
  * `@id`, `@unique`, `@default`, `@updatedAt`
  * every enum and its values

Retention classifications are maintained by hand below; everything else is
derived, so the document cannot drift from the schema.
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA = ROOT / "prisma" / "schema.prisma"
OUTPUT = ROOT / "docs" / "DATA_MODEL.md"

# ---------------------------------------------------------------- retention --
# Financial and employment records. Income Tax Act 1967 s.82 requires business
# records be kept 7 years, so no purge job may touch these.
KEEP_7Y = {
    "invoice", "invoice_line", "invoice_schedule", "invoice_reminder_log",
    "payment", "payslip", "claim", "claim_attachment", "staff_attendance",
}
# Centre-owned teaching material. Outlives any one student — a class is a
# standing class that continues next year with a new cohort.
KEEP_LIBRARY = {
    "course_material", "homework_material", "homework", "quiz", "live_quiz",
    "subject", "course_offering",
}
# Per-student activity that can age out. See the Retention Policy section.
PURGE = {
    "message", "message_attachment", "message_ping", "message_pin", "message_thread",
    "admin_message", "admin_message_attachment", "admin_message_ping", "admin_thread",
    "homework_submission", "homework_submission_attachment", "homework_comment",
    "homework_unsubmit_log", "quiz_submission", "quiz_submission_comment",
    "class_announcement", "class_announcement_attachment", "class_announcement_comment",
    "class_announcement_reaction", "class_announcement_comment_reaction",
    "class_announcement_pin", "live_quiz_session", "live_quiz_participant",
    "live_quiz_answer", "driver_location_ping", "pickup_drop_log", "login_attempt",
    "error_log", "sql_terminal_query", "announcement_read", "app_report",
    "test_result_attachment",
}


def retention(table: str) -> str:
    if table in KEEP_7Y:
        return "KEEP 7y"
    if table in PURGE:
        return "PURGE"
    if table in KEEP_LIBRARY:
        return "KEEP (library)"
    return "KEEP"


# ------------------------------------------------------------------- parsing --
SCALARS = {
    "String", "Int", "BigInt", "Float", "Decimal", "Boolean",
    "DateTime", "Json", "Bytes",
}


def snake(name: str) -> str:
    return re.sub(r"(?<!^)(?=[A-Z])", "_", name).lower()


def strip_comment(line: str) -> str:
    """Drop a trailing // comment, ignoring // inside a quoted string."""
    out, quoted, i = [], False, 0
    while i < len(line):
        ch = line[i]
        if ch == '"':
            quoted = not quoted
        if not quoted and ch == "/" and line[i + 1 : i + 2] == "/":
            break
        out.append(ch)
        i += 1
    return "".join(out).rstrip()


def parse_block(body: str):
    """Fields, table-level attributes and doc comments for one model body."""
    fields, table_attrs, pending = [], [], []
    for raw in body.split("\n"):
        line = raw.strip()
        if not line:
            continue
        if line.startswith("///"):
            pending.append(line[3:].strip())
            continue
        if line.startswith("//"):
            continue
        if line.startswith("@@"):
            table_attrs.append(line)
            pending = []
            continue
        code = strip_comment(line)
        m = re.match(r"^(\w+)\s+(\S+)\s*(.*)$", code)
        if not m:
            pending = []
            continue
        fields.append({
            "name": m.group(1),
            "type": m.group(2),
            "attrs": m.group(3).strip(),
            "doc": " ".join(pending).strip(),
        })
        pending = []
    return fields, table_attrs


def parse_schema(src: str):
    models, enums = [], []
    # Doc comments immediately above a model/enum belong to it.
    for m in re.finditer(
        r"((?:^[ \t]*///[^\n]*\n)*)^(model|enum)[ \t]+(\w+)[ \t]*\{\n(.*?)^\}",
        src, re.S | re.M,
    ):
        doc_lines = [l.strip()[3:].strip() for l in m.group(1).splitlines() if l.strip().startswith("///")]
        kind, name, body = m.group(2), m.group(3), m.group(4)
        doc = " ".join(doc_lines).strip()
        if kind == "enum":
            values, pending = [], []
            for raw in body.split("\n"):
                line = raw.strip()
                if line.startswith("///"):
                    pending.append(line[3:].strip())
                    continue
                if not line or line.startswith("//") or line.startswith("@@"):
                    continue
                values.append({"name": line, "doc": " ".join(pending).strip()})
                pending = []
            enums.append({"name": name, "doc": doc, "values": values})
        else:
            fields, table_attrs = parse_block(body)
            table = name
            for a in table_attrs:
                mm = re.match(r'@@map\("([^"]+)"\)', a)
                if mm:
                    table = mm.group(1)
            models.append({
                "name": name, "table": table, "doc": doc,
                "fields": fields, "table_attrs": table_attrs,
            })
    return models, enums


# ------------------------------------------------------------------ rendering --
def cell(text: str) -> str:
    """Escape a value for a markdown table cell."""
    return (text or "").replace("|", "\\|").replace("\n", " ").strip()


def column_facts(f: dict) -> str:
    bits = []
    attrs = f["attrs"]
    if "@id" in attrs:
        bits.append("**PK**")
    if re.search(r"@unique\b", attrs):
        bits.append("unique")
    if "?" in f["type"]:
        bits.append("nullable")
    d = re.search(r"@default\((.*?)\)(?=\s|$|@)", attrs)
    if d:
        val = d.group(1)
        # @default(dbgenerated("...")) and friends carry a nested paren.
        if val.count("(") != val.count(")"):
            d2 = re.search(r"@default\((.*\))\)", attrs)
            if d2:
                val = d2.group(1)
        bits.append(f"default `{val}`")
    if "@updatedAt" in attrs:
        bits.append("auto-updated")
    native = re.search(r"@db\.(\w+(?:\([^)]*\))?)", attrs)
    if native:
        bits.append(f"`@db.{native.group(1)}`")
    return ", ".join(bits)


def render(models, enums) -> str:
    model_names = {m["name"] for m in models}
    enum_names = {e["name"] for e in enums}
    total_cols = 0
    out = []

    A = out.append
    A("# Data Model")
    A("")
    A("Generated from `prisma/schema.prisma` by `scripts/generate-data-model.py`.")
    A("Do not edit by hand — rerun the script instead.")
    A("")
    A("Column names are the Postgres ones (snake_case), so this is usable")
    A("directly from `psql` and pgAdmin. Each table lists its real columns, its")
    A("relations with their `ON DELETE` behaviour, and its table-level")
    A("constraints and indexes.")
    A("")
    A("**Retention** marks what a purge job may touch — see the Retention Policy")
    A("at the end. `KEEP 7y` is financial/statutory and must never be")
    A("auto-deleted. `KEEP (library)` is centre-owned teaching material that")
    A("outlives any one student. `PURGE` is per-student activity that can age out.")
    A("")
    A("## Tables")
    A("")

    for m in sorted(models, key=lambda x: x["table"]):
        A(f"### `{m['table']}`")
        A("")
        A(f"*Prisma model:* `{m['name']}` · *Retention:* **{retention(m['table'])}**")
        A("")
        if m["doc"]:
            A(f"> {m['doc']}")
            A("")

        columns, relations = [], []
        for f in m["fields"]:
            base = f["type"].rstrip("?").rstrip("[]").rstrip("[")
            base = re.sub(r"[\[\]?]", "", f["type"])
            if base in model_names:
                relations.append((f, base))
            else:
                columns.append((f, base))

        if columns:
            A("| Column | Type | Constraints | Notes |")
            A("|---|---|---|---|")
            for f, base in columns:
                total_cols += 1
                mm = re.search(r'@map\("([^"]+)"\)', f["attrs"])
                col = mm.group(1) if mm else snake(f["name"])
                typ = base + ("[]" if "[]" in f["type"] else "")
                note = f["doc"]
                if base in enum_names:
                    note = (f"enum `{base}`. " + note).strip()
                A(f"| `{col}` | {cell(typ)} | {cell(column_facts(f))} | {cell(note)} |")
            A("")

        if relations:
            A("**Relations**")
            A("")
            A("| Field | Target | Foreign key | On delete |")
            A("|---|---|---|---|")
            optional_scalars = {
                c["name"] for c, _ in columns if "?" in c["type"]
            }
            for f, base in relations:
                rel = f["attrs"]
                fk = re.search(r"fields:\s*\[([^\]]+)\]", rel)
                od = re.search(r"onDelete:\s*(\w+)", rel)
                arr = "[]" in f["type"]
                fk_txt = ", ".join(f"`{x.strip()}`" for x in fk.group(1).split(",")) if fk else ("— (reverse side)" if arr else "—")
                if od:
                    od_txt = f"`{od.group(1)}`"
                elif not fk:
                    od_txt = "—"
                else:
                    # Prisma's implicit referential action depends on whether the
                    # foreign-key scalar is optional: SetNull when it is,
                    # Restrict when it is required. Reporting one for the other
                    # misstates what happens to these rows on a parent delete.
                    names = [x.strip() for x in fk.group(1).split(",")]
                    implicit = "SetNull" if any(n in optional_scalars for n in names) else "Restrict"
                    od_txt = f"`{implicit}` (Prisma default)"
                A(f"| `{f['name']}` | `{base}`{'[]' if arr else ''} | {fk_txt} | {od_txt} |")
            A("")

        constraints = [a for a in m["table_attrs"] if not a.startswith("@@map")]
        if constraints:
            A("**Table constraints and indexes**")
            A("")
            for a in constraints:
                A(f"- `{a}`")
            A("")

    A("---")
    A("")
    A("## Enums")
    A("")
    A("The application branches on these, which is why they are enums rather")
    A("than lookup tables — adding a value requires a migration and a deploy.")
    A("")
    for e in sorted(enums, key=lambda x: x["name"]):
        A(f"### `{e['name']}`")
        A("")
        if e["doc"]:
            A(f"> {e['doc']}")
            A("")
        A("| Value | Notes |")
        A("|---|---|")
        for v in e["values"]:
            A(f"| `{v['name']}` | {cell(v['doc'])} |")
        A("")

    header_counts = (
        f"{len(models)} tables, {total_cols} columns, {len(enums)} enums, "
        f"{sum(len([a for a in m['table_attrs'] if a.startswith('@@unique')]) for m in models)} composite unique "
        f"constraints, {sum(len([a for a in m['table_attrs'] if a.startswith('@@index')]) for m in models)} indexes."
    )
    out.insert(2, header_counts)
    out.insert(3, "")
    return "\n".join(out) + "\n"


def main() -> int:
    if not SCHEMA.exists():
        print(f"schema not found: {SCHEMA}", file=sys.stderr)
        return 1
    models, enums = parse_schema(SCHEMA.read_text())
    doc = render(models, enums)
    retention_doc = ROOT / "scripts" / "data-model-retention.md"
    if retention_doc.exists():
        doc += "\n" + retention_doc.read_text()
    OUTPUT.write_text(doc)
    print(f"{OUTPUT.relative_to(ROOT)}: {len(models)} tables, {len(enums)} enums")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
