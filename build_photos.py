"""Download the reviewed public-domain / CC0 editorial photographs at build time."""
from pathlib import Path
from hashlib import md5
from urllib.parse import quote
from urllib.request import Request,urlopen
import sys
files=[["Sunrise_over_mountain.jpg","C. E. Price"],["Sunrise_mountain.jpg","Andrew McMillan"],["Himalaya_sunrise.jpg","Ali Sabbagh"],["Sunrise_between_the_mountains.jpg","Pavithra thangavel"],["Sunrise_Mountain.jpg","Timmal122"],["Sunrise_over_the_mountains.jpg","Kevin Delvecchio"],["Sunrise_by_the_mountains_and_the_clouds.jpg","Jiafei Slay Queen"]]
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
for i,(name,author) in enumerate(files):
    h=md5(name.encode()).hexdigest()
    url='https://upload.wikimedia.org/wikipedia/commons/'+h[0]+'/'+h[:2]+'/'+quote(name)
    req=Request(url,headers={'User-Agent':'NORTE editorial build (https://github.com/jbardal/Norte)'})
    with urlopen(req,timeout=60) as r:
        data=r.read(15_000_001)
    if len(data)>15_000_000 or not data.startswith(b'\xff\xd8'):raise ValueError(name)
    (out/f'{i}.jpg').write_bytes(data)
