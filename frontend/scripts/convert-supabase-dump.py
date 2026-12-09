#!/usr/bin/env python3
"""Convert Supabase pg_dump data-only output to SQLite/D1 INSERTs."""
import json
import re
import sys
from pathlib import Path


def statements(src):
    pattern = re.compile(r'INSERT INTO "(public|auth)"\."([^"]+)" \((.*?)\) VALUES\s*', re.S)
    pos = 0
    while match := pattern.search(src, pos):
        columns = re.findall(r'"([^"]+)"', match.group(3))
        i = match.end()
        rows = []
        while i < len(src):
            while i < len(src) and src[i].isspace():
                i += 1
            if i >= len(src) or src[i] != '(':
                break
            i += 1
            values, token, quoted, depth = [], [], False, 0
            while i < len(src):
                ch = src[i]
                if quoted:
                    token.append(ch)
                    if ch == "'":
                        if i + 1 < len(src) and src[i + 1] == "'":
                            token.append("'")
                            i += 1
                        else:
                            quoted = False
                elif ch == "'":
                    quoted = True
                    token.append(ch)
                elif ch in "{[":
                    depth += 1
                    token.append(ch)
                elif ch in "}]":
                    depth -= 1
                    token.append(ch)
                elif ch == ',' and depth == 0:
                    values.append(''.join(token).strip())
                    token = []
                elif ch == ')' and depth == 0:
                    values.append(''.join(token).strip())
                    i += 1
                    break
                else:
                    token.append(ch)
                i += 1
            rows.append(values)
            while i < len(src) and src[i].isspace():
                i += 1
            if i < len(src) and src[i] == ',':
                i += 1
                continue
            if i < len(src) and src[i] == ';':
                i += 1
            break
        yield match.group(1), match.group(2), columns, rows
        pos = i


def value(raw, col):
    if raw == 'NULL':
        return None
    if raw == 'true':
        return 1
    if raw == 'false':
        return 0
    if raw.startswith("'") and raw.endswith("'"):
        text = raw[1:-1].replace("''", "'")
        if col == 'reference_links':
            body = text[1:-1]
            if not body:
                return '[]'
            values, token, quoted, escaped = [], [], False, False
            for ch in body:
                if escaped:
                    token.append(ch)
                    escaped = False
                elif ch == '\\':
                    escaped = True
                elif ch == '"':
                    quoted = not quoted
                elif ch == ',' and not quoted:
                    values.append(''.join(token)); token = []
                else:
                    token.append(ch)
            values.append(''.join(token))
            return json.dumps(values, ensure_ascii=False)
        if col in ('details', 'raw_app_meta_data', 'raw_user_meta_data', 'identity_data'):
            try:
                return json.dumps(json.loads(text), ensure_ascii=False)
            except json.JSONDecodeError:
                return text
        return text
    try:
        return int(raw)
    except ValueError:
        try:
            return float(raw)
        except ValueError:
            return raw


def sql_literal(v):
    if v is None:
        return 'NULL'
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def main():
    if len(sys.argv) != 4:
        raise SystemExit('usage: convert-supabase-dump.py public.sql auth.sql output.sql')
    public_dump, auth_dump, output = map(Path, sys.argv[1:])
    converted, counts = [], {}
    for source in (public_dump.read_text(), auth_dump.read_text()):
        for schema, table, cols, rows in statements(source):
            if schema == 'public':
                for row in rows:
                    fields = dict(zip(cols, (value(v, c) for c, v in zip(cols, row))))
                    names = list(fields)
                    converted.append(f'INSERT INTO "{table}" ({", ".join(chr(34)+n+chr(34) for n in names)}) VALUES ({", ".join(sql_literal(fields[n]) for n in names)});')
                    counts[table] = counts.get(table, 0) + 1
            elif table == 'users':
                for row in rows:
                    fields = dict(zip(cols, (value(v, c) for c, v in zip(cols, row))))
                    password = fields.get('encrypted_password')
                    if fields.get('id') and isinstance(password, str) and password.startswith(('$2a$', '$2b$', '$2y$')):
                        converted.append('INSERT INTO "credentials" ("user_id", "password_hash", "updated_at") VALUES (' + ', '.join(sql_literal(v) for v in (fields['id'], password, fields.get('updated_at'))) + ');')
                        counts['credentials'] = counts.get('credentials', 0) + 1
    output.write_text('\n'.join(converted) + '\n')
    print(json.dumps({'inserted_rows': counts, 'sql_statements': len(converted)}))


if __name__ == '__main__':
    main()
