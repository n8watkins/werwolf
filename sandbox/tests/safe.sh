#!/bin/sh
# Runs one heavy command with hard limits, so that a runaway test cannot freeze the computer:
#   sh tests/safe.sh node tests/real.js
# 3 GB of memory and no swap, 4 processor threads, 90 seconds. Everything it started ends with it.
exec systemd-run --user --scope --quiet --collect -p MemoryMax=3G -p MemorySwapMax=0 -p CPUQuota=400% -p RuntimeMaxSec=90 -- nice -n 10 "$@"
