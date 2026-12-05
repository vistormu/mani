# build and start mani locally (uses MANI_DB, default ./mani.sqlite; PORT, default 3000)
run:
    bun run build
    bun dist/bin/cli/index.js serve

# run any cli subcommand against the local db (e.g. just op person list)
op *args:
    bun run src/cli/index.ts op {{args}}

test:
    bun run test

# the milestone gate: typecheck, unit/property/acceptance tests, production build
check:
    bun run check

# end-to-end playwright tests against a fresh seeded server
e2e:
    bun run e2e

# visual verification against approved figma frames
visual:
    bun run visual

# build the container image locally to test it
image version="dev":
    docker build -t mani:{{version}} .

# tag main and push; github tests it and publishes ghcr.io/vistormu/mani:<version>
# usage: just release vX.Y.Z (with no argument, prints the last tag)
release version="":
    #!/usr/bin/env bash
    set -euo pipefail
    v="{{version}}"
    last=$(git describe --tags --abbrev=0 --match 'v*' 2>/dev/null || echo none)
    [ -n "$v" ] || { echo "last release: $last. release one with: just release vX.Y.Z"; exit 0; }
    [[ "$v" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "a version is vX.Y.Z, like v0.1.0 (got $v)"; exit 1; }
    [ "$(git branch --show-current)" = main ] || { echo "release from main"; exit 1; }
    [ -z "$(git status --porcelain)" ] || { echo "the tree has changes: commit them first"; exit 1; }
    git fetch -q origin main --tags
    [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ] || { echo "main is not on github: git push first"; exit 1; }
    ! git rev-parse -q --verify "refs/tags/$v" >/dev/null || { echo "$v exists (last release: $last)"; exit 1; }
    just check
    git tag -a "$v" -m "mani $v"
    git push origin "$v"
    echo "$v is on its way: https://github.com/vistormu/mani/actions"
    echo "then: ghcr.io/vistormu/mani:$v"
