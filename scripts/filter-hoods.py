"""Keeps the neighbourhood and village records from Who's On First's India archive. Used by build-areas.mjs.
  curl -L https://codeload.github.com/whosonfirst-data/whosonfirst-data-admin-in/tar.gz/refs/heads/master | python3 -I scripts/filter-hoods.py > hoods.jsonl
"""
import json, sys, tarfile

HOODS = {"neighbourhood", "macrohood", "borough"}
with tarfile.open(fileobj=sys.stdin.buffer, mode="r|gz") as archive:
    for member in archive:
        archive.members = []  # do not hold a million entries in memory
        if not member.isfile() or not member.name.endswith(".geojson") or "-alt-" in member.name:
            continue
        p = json.loads(archive.extractfile(member).read())["properties"]
        if p.get("wof:placetype") not in HOODS | {"locality"} or p.get("edtf:deprecated") or p.get("wof:superseded_by") or p.get("mz:is_current") == 0:
            continue
        lat, lng = p.get("lbl:latitude") or p.get("geom:latitude"), p.get("lbl:longitude") or p.get("geom:longitude")
        if p.get("wof:name") and lat and lng:
            # Records known to more than one gazetteer are the better-known places. Villages (-1) only confirm positions.
            known = len([k for k in p.get("wof:concordances") or {} if not k.startswith("ks:")])
            print(json.dumps([p["wof:name"], lat, lng, known if p["wof:placetype"] in HOODS else -1]))
