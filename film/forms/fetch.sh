#!/bin/sh
# Fetches the human body the people stand on: the base mesh, its shapes and its bones from MakeHuman, released as CC0.
# Only data is taken, none of its program. It lands in film/forms/.cache and is not part of this repository.
set -e
cd "$(dirname "$0")" && mkdir -p .cache && cd .cache
[ -d human/.git ] || git clone --quiet --no-checkout --filter=blob:none https://github.com/makehumancommunity/makehuman human
cd human && git config gc.auto 0
git sparse-checkout set --no-cone '/LICENSE*' '/makehuman/data/3dobjs/base.obj' '/makehuman/data/rigs/' '/makehuman/data/targets/macrodetails/' '/makehuman/data/targets/expression/units/caucasian/' \
  '/makehuman/data/targets/head/*.target' '/makehuman/data/targets/nose/*.target' '/makehuman/data/targets/chin/*.target' '/makehuman/data/targets/cheek/*.target' '/makehuman/data/targets/forehead/*.target' \
  '/makehuman/data/targets/eyes/*.target' '/makehuman/data/targets/mouth/*.target' '/makehuman/data/targets/neck/*.target' '/makehuman/data/targets/eyebrows/*.target' '/makehuman/data/targets/ears/*.target'
git checkout --quiet a8bc2d54ff0ac92e78ff71431b1023eda42bf482
