#!/bin/bash
# bodies → their files, then the pictures: bash town/tools/make.sh
set -e; cd "$(dirname "$0")"; node people.cjs mf; python3 - <<'P'
import gzip
for k in 'mf':
    p = '../data/people_%s.bin' % k; open(p + '.gz', 'wb').write(gzip.compress(open(p, 'rb').read(), 9, mtime=0))
P
python3 paint.py "$@"
