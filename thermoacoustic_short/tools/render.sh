#!/bin/bash
# The native renderer splits on shot boundaries and resumes existing shots.
set -eu
cd "$(dirname "$0")/.."
exec python3 -m tools.render_shots
