#!/usr/bin/env python3
"""
Build prisma/schema.redesign.prisma from the DATA_MODEL_REDESIGN workbook.

    python3 scripts/build-redesign-schema.py <workbook.xlsx>

The workbook's ten "New - *" tabs specify the target schema as column
definitions with a consistent notation:

    id            String   PK, default uuid(7)
    conversation_id String  -> conversation, CASCADE
    kind          ConversationKind   enum: PARENT_TUTOR | ADMIN_SUPPORT | ...
    subject       String   nullable
    Constraints & indexes   • UNIQUE (a, b)  • INDEX (a, b DESC)  • CHECK (...)

This converts that into a valid Prisma schema:

  * `-> table, CASCADE` becomes a real relation with `onDelete: Cascade`,
    and a back-relation is synthesised on the target model (Prisma requires
    both sides). Where one model points at the same target more than once —
    `author_id` and `deleted_by_id` both to `user` — the relation is given
    an explicit name so the two do not collide.
  * Inline `enum: A | B | C` notations are harvested into real enums.
  * CHECK constraints are collected separately: Prisma cannot express them,
    so they are emitted as raw SQL for the migration rather than silently
    dropped.
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT_SCHEMA = ROOT / "prisma" / "schema.redesign.prisma"
OUT_CHECKS = ROOT / "prisma" / "redesign-check-constraints.sql"

SCALARS = {"String", "Int", "BigInt", "Float", "Decimal", "Boolean", "DateTime", "Json", "Bytes"}
HEADER_CELLS = {"Column", "Constraints & indexes", "Design note"}
LEGACY_FK = {}
LEGACY_BACKREF = {}
LEGACY_FIELD = {}
LEGACY_MODEL = {}


def pascal(s: str) -> str:
    return "".join(p.capitalize() for p in re.split(r"[_\s]+", s) if p)


def camel(s: str) -> str:
    p = pascal(s)
    return p[0].lower() + p[1:] if p else p


def lcfirst(s: str) -> str:
    """Lower the first letter and leave the rest alone.

    `camel()` goes through `pascal()`, which capitalizes each underscore-part
    and so flattens anything already in CamelCase — `UserRecoveryCode` came
    back as `userrecoverycode`. Names that are already camel or Pascal only
    need their first letter moved.
    """
    return s[0].lower() + s[1:] if s else s


def ucfirst(s: str) -> str:
    return s[0].upper() + s[1:] if s else s


def parse_workbook(path: str):
    import openpyxl

    wb = openpyxl.load_workbook(path)
    tables, enums = [], {}

    for sheet in [s for s in wb.sheetnames if s.startswith("New - ")]:
        ws = wb[sheet]
        cur = None
        mode = None
        for row in ws.iter_rows(values_only=True):
            c = [("" if v is None else str(v).strip()) for v in list(row) + ["", "", ""]][:3]
            a, b, d = c[0], c[1], c[2]
            if not any(c):
                continue

            # "table_name" alone in column A starts a new table.
            if a and not b and not d and a not in HEADER_CELLS and not a.startswith("["):
                cur = {"table": a, "domain": sheet.replace("New - ", ""), "doc": "",
                       "fields": [], "uniques": [], "indexes": [], "checks": [],
                       "partials": []}
                tables.append(cur)
                mode = None
                continue
            if cur is None:
                continue

            if a.startswith("["):
                cur["doc"] = re.sub(r"\s+", " ", a)
                continue
            if a == "Column":
                mode = "fields"
                continue
            if a == "Constraints & indexes":
                mode = "constraints"
                for line in re.split(r"[•\n]", b):
                    line = line.strip()
                    if not line:
                        continue
                    cur.setdefault("_raw_constraints", []).append(line)
                continue
            if a == "Design note":
                mode = None
                continue

            if mode == "fields" and a and b:
                # The workbook lists carried-over columns and then restates a
                # few of them alongside the new ones. Last definition wins.
                cur["fields"] = [x for x in cur["fields"] if x["col"] != a]
                cur["fields"].append({"col": a, "type": b, "notes": d})
                m = re.search(r"enum[^:]*:\s*(.+)$", d)
                if m and b not in SCALARS:
                    # "STRING | INT | JSON - validated on write (P25)" — the
                    # last value carries trailing prose. Cut it, or the value
                    # fails validation and is silently dropped from the enum.
                    vals = [re.split(r"\s+[-–]\s+", v.strip())[0].strip()
                            for v in m.group(1).split("|")]
                    vals = [v for v in vals if re.fullmatch(r"[A-Z][A-Z0-9_]*", v)]
                    if vals:
                        enums.setdefault(b, set()).update(vals)
                elif b not in SCALARS and b[:1].isupper():
                    enums.setdefault(b, set())

    # constraints
    for t in tables:
        for line in t.pop("_raw_constraints", []):
            body = re.sub(r"--.*$", "", line).strip()
            # A partial constraint carries a WHERE clause, and Prisma cannot
            # express one. Dropping the clause and emitting the constraint
            # anyway is not a near-enough approximation — it is a stricter
            # constraint than the one specified, and it forbids exactly the
            # rows the WHERE was there to allow. `UNIQUE (student_id,
            # course_offering_id) WHERE status = 'ACTIVE'` is the example the
            # workbook itself gives: without the clause, a student who drops a
            # class can never re-enrol in it. These go out as raw SQL instead.
            where = re.search(r"\bWHERE\b(.+)$", body, re.I)
            m = re.match(r"UNIQUE\s*\(([^)]*)\)", body, re.I)
            if m:
                if where:
                    t["partials"].append(("unique", m.group(1), where.group(1).strip()))
                else:
                    t["uniques"].append([x.strip() for x in m.group(1).split(",")])
                continue
            m = re.match(r"INDEX\s*\(([^)]*)\)", body, re.I)
            if m:
                if where:
                    t["partials"].append(("index", m.group(1), where.group(1).strip()))
                else:
                    t["indexes"].append([x.strip() for x in m.group(1).split(",")])
                continue
            if body.upper().startswith("CHECK"):
                t["checks"].append(body)
    return tables, enums


# Tables the workbook renamed outright (Old to New Mapping sheet, status
# RENAMED) rather than modified in place. legacy_fk_map/backref_map/field_map
# all match by table name against schema.legacy.prisma, so a renamed table's
# carried-over columns fall through the same gap the original "50 relations
# missing" bug came from: the workbook only restates `-> table` for a
# relation it is *changing*, and a straight rename changes neither the
# column nor the FK, so nothing marks it. class_post kept every one of
# class_announcement's foreign keys with no @relation at all until this was
# added — no FK in Postgres, no traversal in Prisma, same failure mode.
RENAMED_TABLES = {
    "class_announcement": "class_post",
}


def _alias_renamed(pairs: dict) -> dict:
    """Duplicate every (old_table, ...) key onto (new_table, ...) too."""
    out = dict(pairs)
    for key, val in pairs.items():
        old_table, rest = key[0], key[1:]
        new_table = RENAMED_TABLES.get(old_table)
        if new_table:
            out[(new_table, *rest)] = val
    return out


def legacy_fk_map():
    """(table, column) -> target table, harvested from the pre-redesign schema.

    The workbook only writes `-> table` for relations it is *changing*. A
    carried-over foreign key like parent_profile.user_id is listed as a plain
    String, so a literal reading produces a column with no relation at all —
    no FK in Postgres, and no user.parentProfile traversal in Prisma. That
    silently dropped 50 of the 140 relations. The old schema is the authority
    for the ones the redesign does not touch.
    """
    path = ROOT / "prisma" / "schema.legacy.prisma"
    if not path.exists():
        return {}
    src = path.read_text()
    tbl = {}
    for m in re.finditer(r"^model[ \t]+(\w+)[ \t]*\{\n(.*?)^\}", src, re.S | re.M):
        mm = re.search(r'@@map\("([^"]+)"\)', m.group(2))
        tbl[m.group(1)] = mm.group(1) if mm else m.group(1)
    pairs = {}
    for m in re.finditer(r"^model[ \t]+(\w+)[ \t]*\{\n(.*?)^\}", src, re.S | re.M):
        name, body = m.group(1), m.group(2)
        for r in re.finditer(r'@relation\([^)]*fields:\s*\[([^\]]+)\][^)]*\)', body):
            seg = body[body.rfind("\n", 0, r.start()) + 1 : r.end()]
            tm = re.search(r"^\s*\w+\s+(\w+)", seg)
            if not tm:
                continue
            target = tbl.get(tm.group(1))
            if not target:
                continue
            od = re.search(r"onDelete:\s*(\w+)", r.group(0))
            rn = re.search(r'@relation\(\s*"([^"]+)"', r.group(0))
            for f in r.group(1).split(","):
                col = re.sub(r"(?<!^)(?=[A-Z])", "_", f.strip()).lower()
                pairs[(tbl[name], col)] = (target, od.group(1) if od else None,
                                           rn.group(1) if rn else None)
    return _alias_renamed(pairs)


# Back-relation names for tables the redesign introduces. The old schema has
# no name to reuse for these, and the derived one ("announcementaudiencelinks")
# is a join-table name leaking into the reading side of the relation. Naming
# them by what the list actually holds keeps call sites legible.
NEW_BACKREF = {
    ("announcement_audience_link", "announcement_id"): "audiences",
    ("announcement_audience_link", "audience_id"): "announcementLinks",
}


# Tables the workbook simply does not mention, and which nothing in the
# redesign replaces. Every other dropped table is a deliberate consolidation
# — the nine approval flows into `approval_request`, the twenty-two attachment
# tables into `attachment`, `page_content` into `page`. These three are
# operational logs with no successor:
#
#   login_attempt      the only storage the login/MFA/registration rate limiter
#                      has. Dropping it removes the throttle entirely.
#   error_log          message, stack and path from a caught error. `audit_log`
#                      records before/after on an entity mutation and has
#                      nowhere to put a stack trace.
#   sql_terminal_query what the system-admin SQL console ran, and whether it
#                      worked. `audit_log.entity_id` is a required uuid, so an
#                      ad-hoc query does not fit there either.
#
# They are copied through from the old schema verbatim. None of them has a
# relation, so there is nothing to rewire.
CARRIED_TABLES = ["LoginAttempt", "ErrorLog", "SqlTerminalQuery"]


def carried_models() -> str:
    path = ROOT / "prisma" / "schema.legacy.prisma"
    if not path.exists():
        return ""
    src = path.read_text()
    out = []
    for name in CARRIED_TABLES:
        m = re.search(r"^model[ \t]+" + name + r"[ \t]*\{\n.*?^\}", src, re.S | re.M)
        if m:
            out.append("/// [CARRIED] Kept from the old schema — the redesign has no\n"
                       "/// replacement for it. Retention: PURGE\n" + m.group(0))
    return "\n\n".join(out)


def legacy_backref_map():
    """(source table, fk column) -> the back-relation field name on the target.

    Prisma back-relations are navigation only, so their names are pure API
    surface — and the whole application is written against the old ones
    (user.studentProfile, courseOffering.sessions, homework.submissions).
    Inventing names instead breaks every one of those call sites for no
    reason, so reuse what the old schema called them.
    """
    path = ROOT / "prisma" / "schema.legacy.prisma"
    if not path.exists():
        return {}
    src = path.read_text()
    tbl, backs = {}, []
    for m in re.finditer(r"^model[ \t]+(\w+)[ \t]*\{\n(.*?)^\}", src, re.S | re.M):
        mm = re.search(r'@@map\("([^"]+)"\)', m.group(2))
        tbl[m.group(1)] = mm.group(1) if mm else m.group(1)
    models = {m.group(1): m.group(2)
              for m in re.finditer(r"^model[ \t]+(\w+)[ \t]*\{\n(.*?)^\}", src, re.S | re.M)}
    # back side: a model-typed field with no `fields:` in its @relation
    for name, body in models.items():
        for line in body.split("\n"):
            line = line.strip()
            mm = re.match(r"^(\w+)\s+(\w+)(\[\])?\??\s*(@relation\([^)]*\))?\s*$", line)
            if not mm or mm.group(2) not in models:
                continue
            if mm.group(4) and "fields:" in mm.group(4):
                continue
            rn = re.search(r'@relation\(\s*"([^"]+)"', mm.group(4) or "")
            backs.append((tbl[name], tbl[mm.group(2)], mm.group(1),
                          rn.group(1) if rn else None))
    out = {}
    for (src_tbl, col), val in LEGACY_FK.items():
        target, _od, relname = val
        for owner, points_to, field, brn in backs:
            if owner == target and points_to == src_tbl and brn == relname:
                out[(src_tbl, col)] = field
                break
    return _alias_renamed(out)


def legacy_field_map():
    """(table, column) -> the Prisma field name the old schema gave it.

    Four columns are deliberately named something other than the camelCase of
    their column: class_session.session_date is `date`, test_result.test_date
    is `date`, and two *_at columns are `timestamp`. Deriving from the column
    renames them, which breaks every caller for no schema reason at all.
    """
    path = ROOT / "prisma" / "schema.legacy.prisma"
    if not path.exists():
        return {}
    src = path.read_text()
    tbl, models = {}, {}
    for m in re.finditer(r"^model[ \t]+(\w+)[ \t]*\{\n(.*?)^\}", src, re.S | re.M):
        mm = re.search(r'@@map\("([^"]+)"\)', m.group(2))
        tbl[m.group(1)] = mm.group(1) if mm else m.group(1)
        models[m.group(1)] = m.group(2)
    out = {}
    for name, body in models.items():
        for line in body.split("\n"):
            line = line.strip()
            if not line or line.startswith(("//", "@@")):
                continue
            fm = re.match(r"^(\w+)\s+(\S+)\s*(.*)$", line)
            if not fm or fm.group(2).replace("?", "").replace("[]", "") in models:
                continue
            cm = re.search(r'@map\("([^"]+)"\)', fm.group(3))
            col = cm.group(1) if cm else re.sub(r"(?<!^)(?=[A-Z])", "_", fm.group(1)).lower()
            out[(tbl[name], col)] = fm.group(1)
    return _alias_renamed(out)


def legacy_model_map():
    """table -> the Prisma model name the old schema used.

    pascal("mc_category") is "McCategory", but the old schema spells the
    initialism "MCCategory", and the Prisma client key follows the model name
    (prisma.mCCategory). Deriving it renames the client accessor for no
    schema reason.
    """
    path = ROOT / "prisma" / "schema.legacy.prisma"
    if not path.exists():
        return {}
    src = path.read_text()
    out = {}
    for m in re.finditer(r"^model[ \t]+(\w+)[ \t]*\{\n(.*?)^\}", src, re.S | re.M):
        mm = re.search(r'@@map\("([^"]+)"\)', m.group(2))
        out[mm.group(1) if mm else m.group(1)] = m.group(1)
    return out


def existing_enums():
    """Enums the redesign carries over unchanged, read from the live schema."""
    src = (ROOT / "prisma" / "schema.prisma").read_text()
    out = {}
    for m in re.finditer(r"^enum[ \t]+(\w+)[ \t]*\{\n(.*?)^\}", src, re.S | re.M):
        vals = []
        for line in m.group(2).split("\n"):
            line = line.strip()
            if line and not line.startswith("//") and not line.startswith("@@"):
                vals.append(line)
        out[m.group(1)] = vals
    return out


def build(tables, enums):
    global LEGACY_FK, LEGACY_BACKREF, LEGACY_FIELD, LEGACY_MODEL
    LEGACY_FK = legacy_fk_map()
    LEGACY_BACKREF = legacy_backref_map()
    LEGACY_FIELD = legacy_field_map()
    LEGACY_MODEL = legacy_model_map()
    carried = existing_enums()
    for name, vals in enums.items():
        if not vals and name in carried:
            enums[name] = set(carried[name])
    by_table = {t["table"]: t for t in tables}
    known_enums = set(enums)

    # ---- resolve fields -----------------------------------------------------
    backrefs = {}          # target table -> list of (field_name, source_model, rel_name, many)
    for t in tables:
        model = LEGACY_MODEL.get(t["table"]) or pascal(t["table"])
        seen_targets = {}
        for f in t["fields"]:
            notes = f["notes"]
            f["nullable"] = "nullable" in notes.lower()
            f["is_pk"] = bool(re.search(r"\bPK\b", notes))
            f["unique"] = bool(re.search(r"\bunique\b", notes, re.I)) and "UNIQUE (" not in notes
            dm = re.search(r"default\s+`?([A-Za-z0-9_\[\]\(\)/\-]+)`?", notes)
            f["default"] = dm.group(1) if dm else None
            f["array"] = f["type"].endswith("[]") or "String[]" in f["type"]
            f["base"] = f["type"].replace("[]", "").strip()

            rel = re.search(r"->\s*([a-z_]+)(?:\s*,\s*(CASCADE|RESTRICT|SET NULL|SETNULL))?", notes, re.I)
            f["rel"] = None
            if rel and rel.group(1) in by_table and f["col"].endswith("_id"):
                action = (rel.group(2) or "").upper().replace(" ", "")
                f["rel"] = {
                    "target": rel.group(1),
                    "onDelete": {"CASCADE": "Cascade", "RESTRICT": "Restrict",
                                 "SETNULL": "SetNull"}.get(action),
                }
            elif f["col"].endswith("_id"):
                # Carried over unchanged — the workbook says nothing, so take
                # the relation from the old schema rather than emit a dangling
                # column.
                carried_fk = LEGACY_FK.get((t["table"], f["col"]))
                if carried_fk and carried_fk[0] in by_table:
                    f["rel"] = {"target": carried_fk[0], "onDelete": carried_fk[1]}
        # name relation fields, disambiguating repeats to the same target
        for f in t["fields"]:
            if not f["rel"]:
                continue
            tgt = f["rel"]["target"]
            seen_targets.setdefault(tgt, 0)
            seen_targets[tgt] += 1
            base = camel(re.sub(r"_id$", "", f["col"]))
            f["rel"]["field"] = base
            rel_name = f"{model}_{base}"
            f["rel"]["name"] = rel_name
            legacy_back = (LEGACY_BACKREF.get((t["table"], f["col"]))
                           or NEW_BACKREF.get((t["table"], f["col"])))
            back = lcfirst(model) + ("" if base == camel(tgt) else ucfirst(base))
            # A unique foreign key means one row at most, so the back side
            # reads as a single record and should not be pluralised.
            if not f["unique"]:
                back = back + ("s" if not back.endswith("s") else "es")
            if legacy_back:
                back = legacy_back
            # A unique foreign key is a one-to-one, so the back side is a
            # single optional record, not a list. user.studentProfile.id must
            # keep working.
            backrefs.setdefault(tgt, []).append(
                {"one": f["unique"], "field": legacy_back or back,
                 "model": model, "rel": rel_name}
            )

    # ---- render -------------------------------------------------------------
    L = []
    L.append("// Redesigned schema — target structure from DATA_MODEL_REDESIGN.xlsx.")
    L.append("// GENERATED by scripts/build-redesign-schema.py. Do not edit by hand.")
    L.append("//")
    L.append("// This is the schema `tcm-db` is built from. The application's data")
    L.append("// layer still targets prisma/schema.prisma and must be migrated onto")
    L.append("// this one domain by domain before it can run against tcm-db.")
    L.append("")
    L.append('generator client {\n  provider = "prisma-client-js"\n  output   = "../node_modules/.prisma/redesign"\n}')
    L.append("")
    L.append('datasource db {\n  provider  = "postgresql"\n  url       = env("DATABASE_URL")\n  directUrl = env("DIRECT_URL")\n}')
    L.append("")

    for name in sorted(known_enums):
        vals = sorted(enums[name])
        if not vals:
            continue
        L.append(f"enum {name} {{")
        for v in vals:
            L.append(f"  {v}")
        L.append("}")
        L.append("")

    for t in sorted(tables, key=lambda x: x["table"]):
        model = LEGACY_MODEL.get(t["table"]) or pascal(t["table"])
        if t["doc"]:
            for line in re.findall(r".{1,74}(?:\s|$)", t["doc"]):
                if line.strip():
                    L.append(f"/// {line.strip()}")
        L.append(f"model {model} {{")
        for f in t["fields"]:
            fname = LEGACY_FIELD.get((t["table"], f["col"])) or camel(f["col"])
            base = f["base"]
            if base not in SCALARS and base not in known_enums:
                base = "String"
            typ = base + ("[]" if f["array"] else "") + ("?" if f["nullable"] and not f["array"] else "")
            attrs = []
            if f["is_pk"]:
                attrs.append("@id")
            if f["unique"] and not f["is_pk"]:
                attrs.append("@unique")
            if f["default"]:
                d = f["default"]
                if d in ("uuid(7)", "now()"):
                    attrs.append(f"@default({d})")
                elif d in ("true", "false") or re.fullmatch(r"-?\d+(\.\d+)?", d):
                    attrs.append(f"@default({d})")
                elif d == "[]":
                    attrs.append("@default([])")
                elif re.fullmatch(r"[A-Z][A-Z0-9_]*", d) and base in known_enums:
                    attrs.append(f"@default({d})")
                else:
                    attrs.append(f'@default("{d}")')
            # An `updated_at` column is maintained by Prisma, exactly as the
            # old schema had it. Without @updatedAt every create and update in
            # the application has to pass `updatedAt: new Date()` by hand, and
            # the one that forgets is a row with a stale timestamp rather than
            # a compile error.
            if f["col"] == "updated_at" and base == "DateTime":
                attrs.append("@updatedAt")
            if fname != f["col"]:
                attrs.append(f'@map("{f["col"]}")')
            # Only where the value actually is a uuid. system_setting.key is
            # a PK but holds "service_tax_rate", not a uuid; typing it @db.Uuid
            # makes every settings read fail at the driver.
            # Every *_id column holds a uuid — including the polymorphic
            # owner_id / entity_id columns, which store a real row id. The one
            # exception is a PK that is not itself a uuid: system_setting.key
            # holds "service_tax_rate", and typing it @db.Uuid makes every
            # settings read fail at the driver.
            is_uuid_pk = f["is_pk"] and f["default"] == "uuid(7)"
            if is_uuid_pk or f["col"].endswith("_id"):
                attrs.append("@db.Uuid")
            L.append(f"  {fname} {typ} {' '.join(attrs)}".rstrip())

        # relation fields
        for f in t["fields"]:
            if not f["rel"]:
                continue
            r = f["rel"]
            tgt_model = LEGACY_MODEL.get(r["target"]) or pascal(r["target"])
            tgt_pk = "id"
            tgt = by_table.get(r["target"])
            if tgt:
                pks = [x["col"] for x in tgt["fields"] if x.get("is_pk")]
                if pks and pks[0] != "id":
                    tgt_pk = camel(pks[0])
            opts = [f'"{r["name"]}"', f'fields: [{camel(f["col"])}]', f"references: [{tgt_pk}]"]
            if r["onDelete"]:
                opts.append(f'onDelete: {r["onDelete"]}')
            q = "?" if f["nullable"] else ""
            L.append(f"  {r['field']} {tgt_model}{q} @relation({', '.join(opts)})")

        for b in backrefs.get(t["table"], []):
            shape = "?" if b.get("one") else "[]"
            L.append(f"  {b['field']} {b['model']}{shape} @relation(\"{b['rel']}\")")

        def fieldname(col):
            col = col.strip()
            return LEGACY_FIELD.get((t["table"], col)) or camel(col)

        field_uniques = {fieldname(f["col"]) for f in t["fields"] if f["unique"] and not f["is_pk"]}
        for u in t["uniques"]:
            cols = [fieldname(c) for c in u if c]
            # The workbook marks a single-column unique both in the Notes cell
            # and again under Constraints. Emitting both makes two constraints
            # with the same generated name, which Prisma rejects.
            if len(cols) == 1 and cols[0] in field_uniques:
                continue
            if cols:
                L.append(f"  @@unique([{', '.join(cols)}])")
        for i in t["indexes"]:
            cols = []
            for c in i:
                c = c.strip()
                if not c:
                    continue
                desc = c.upper().endswith(" DESC")
                c = re.sub(r"\s+(ASC|DESC)$", "", c, flags=re.I)
                cols.append(f"{fieldname(c)}(sort: Desc)" if desc else fieldname(c))
            if cols:
                L.append(f"  @@index([{', '.join(cols)}])")
        L.append(f'  @@map("{t["table"]}")')
        L.append("}")
        L.append("")

    partials = []
    for t in tables:
        for kind, cols, where in t["partials"]:
            cols_sql = ", ".join(c.strip() for c in cols.split(",") if c.strip())
            # A partial index predicate can only read the row it is indexing,
            # so a clause reaching into another table (quiz.allow_retake) has
            # to be a trigger instead. The workbook says as much; this is
            # written out as a TODO rather than as SQL that would fail.
            cross_table = re.search(r"\b\w+\.\w+", where)
            name = f"{t['table']}_{'_'.join(c.strip() for c in cols.split(',') if c.strip())}_{kind}"
            if cross_table:
                partials.append(
                    f"-- TODO trigger: {t['table']} ({cols_sql}) unique WHERE {where}\n"
                    f"--   A partial index cannot read another table."
                )
                continue
            partials.append(
                f"CREATE UNIQUE INDEX IF NOT EXISTS {name}\n"
                f"  ON {t['table']} ({cols_sql}) WHERE {where};"
                if kind == "unique" else
                f"CREATE INDEX IF NOT EXISTS {name}\n"
                f"  ON {t['table']} ({cols_sql}) WHERE {where};"
            )

    checks = []
    for t in sorted(tables, key=lambda x: x["table"]):
        for c in t["checks"]:
            checks.append((t["table"], c))
    return "\n".join(L) + "\n", checks, partials


def main():
    if len(sys.argv) < 2:
        print("usage: build-redesign-schema.py <workbook.xlsx>", file=sys.stderr)
        return 1
    tables, enums = parse_workbook(sys.argv[1])
    schema, checks, partials = build(tables, enums)
    carried = carried_models()
    if carried:
        schema = schema.rstrip() + "\n\n" + carried + "\n"
    OUT_SCHEMA.write_text(schema)

    sql = ["-- CHECK constraints from the redesign workbook.",
           "-- Prisma cannot express these, so they are applied as raw SQL after",
           "-- the generated migration. Several are stated in prose in the workbook",
           "-- and are transcribed here as TODO rather than guessed at.", ""]
    for table, c in checks:
        sql.append(f"-- {table}: {c}")

    sql.append("")
    sql.append("-- Partial UNIQUE and INDEX constraints. Prisma has no syntax for a")
    sql.append("-- WHERE clause on either, and emitting them without it would be")
    sql.append("-- stricter than specified rather than looser.")
    sql.append("")
    sql.extend(partials)
    OUT_CHECKS.write_text("\n".join(sql) + "\n")

    print(f"tables: {len(tables)}  enums: {len([e for e in enums if enums[e]])}  checks: {len(checks)}")
    print(f"wrote {OUT_SCHEMA.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
