#!/bin/bash
# Regenerates sheet.html with the SVGs embedded (works from file:// and the preview pane)
D=$(dirname "$0")
uri(){ if [ -f "$D/$1" ]; then echo "data:image/svg+xml;base64,$(base64 -w0 "$D/$1")"; fi; }
F=$(uri m-front.svg); P=$(uri m-profile.svg); B=$(uri m-badge.svg)
row(){ # src title iosSize
  echo "<h2>$2</h2><div class=\"row\">"
  for s in 256 96 48 32 16; do echo "<div class=\"cell\"><img src=\"$1\" width=\"$s\" height=\"$s\"><div>${s}px</div></div>"; done
  echo "<div class=\"cell\"><div class=\"hdr\"><img src=\"$1\" width=\"30\" height=\"30\"><span>WHO <b>DEY</b> TRACKER</span></div><div>mobile header 56px</div></div>"
  for s in 48 32 16; do echo "<div class=\"cell\"><canvas class=\"px\" data-src=\"$1\" data-s=\"$s\"></canvas><div>${s}px actual pixels, 4x</div></div>"; done
  echo "<div class=\"cell\"><div class=\"ios\"><img src=\"$1\" width=\"$3\" height=\"$3\"></div><div>iOS tile 60px</div></div></div>"
}
{
cat <<'H'
<!doctype html><html><head><meta charset="utf-8"><title>Who Dey Tracker - modern tiger marks</title>
<style>
body{background:#1E1E22;color:#F5F5F4;font-family:system-ui,"Segoe UI",sans-serif;margin:24px}
h1{font-size:20px}h2{font-size:14px;letter-spacing:.08em;text-transform:uppercase;color:#FB4F14;margin:30px 0 10px}
.row{display:flex;align-items:flex-end;gap:22px;flex-wrap:wrap}
.cell{display:flex;flex-direction:column;align-items:center;gap:6px;font-size:11px;color:#9a9aa2}
.hdr{width:340px;height:56px;background:#0B0B0C;display:flex;align-items:center;gap:10px;padding:0 14px;box-sizing:border-box}
.hdr span{font-weight:800;font-size:17px;letter-spacing:.05em;color:#F5F5F4}.hdr b{color:#FB4F14}
canvas.px{image-rendering:pixelated;background:#1E1E22;outline:1px solid #333}
.ios{width:60px;height:60px;border-radius:13px;background:#0B0B0C;display:flex;align-items:center;justify-content:center;overflow:hidden}
</style></head><body>
<h1>Who Dey Tracker: modern / esports tiger marks (original artwork, unofficial)</h1>
<p style="color:#9a9aa2;font-size:12px">Source files: m-front.svg, m-profile.svg, m-badge.svg (embedded below; regenerate with build-sheet.sh)</p>
H
row "$F" "1. Front (m-front.svg)" 52
row "$P" "2. Profile (m-profile.svg)" 52
row "$B" "3. Badge (m-badge.svg)" 60
cat <<'S'
<script>
for(const c of document.querySelectorAll("canvas.px")){const s=+c.dataset.s;c.width=s;c.height=s;c.style.width=c.style.height=(s*4)+"px";const i=new Image();i.onload=()=>c.getContext("2d").drawImage(i,0,0,s,s);i.src=c.dataset.src;}
</script></body></html>
S
} > "$D/sheet.html"
