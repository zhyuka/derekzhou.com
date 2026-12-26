# film-run.py <xctestrun>: XCTest keeps the screen's recording of every test (FilmTests), in the xcresult, for good:
# PreferredScreenCaptureFormat = screenRecording and SystemAttachmentLifetime = keepAlways on each test target
# (both .xctestrun formats: v1 has the targets at the top, v2 under TestConfigurations).
import plistlib, sys
p = sys.argv[1]
d = plistlib.load(open(p, 'rb'))
ts = [t for c in d.get('TestConfigurations', []) for t in c.get('TestTargets', [])] + [v for v in d.values() if isinstance(v, dict) and 'TestBundlePath' in v]
for t in ts:
    t['PreferredScreenCaptureFormat'] = 'screenRecording'
    t['SystemAttachmentLifetime'] = 'keepAlways'
plistlib.dump(d, open(p, 'wb'))
print(p, len(ts), 'test targets set to keep the screen recording')
