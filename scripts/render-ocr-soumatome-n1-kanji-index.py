import pymupdf as pdf, tempfile, subprocess, json, pathlib
root=pathlib.Path.cwd(); tmp=pathlib.Path(tempfile.gettempdir())/'soumatome-n1-kanji-index-ocr';tmp.mkdir(exist_ok=True)
doc=pdf.open(root/'assets/N1/Nihongo Sou Matome N1 - Kanji.pdf')
out=tmp/'pages.jsonl';done=set()
if out.exists():
 for line in out.read_text(encoding='utf8').splitlines():
  try: done.add(json.loads(line)['page'])
  except ValueError: pass
with out.open('a',encoding='utf8') as f:
 for i in range(139,159):
  if i in done:continue
  im=tmp/'page.png';doc[i].get_pixmap(matrix=pdf.Matrix(2,2)).save(im)
  r=subprocess.run(['powershell.exe','-NoProfile','-ExecutionPolicy','Bypass','-File',str(root/'scripts/ocr-soumatome-n1-kanji.ps1'),'-ImagePath',str(im)],capture_output=True)
  if r.returncode:raise RuntimeError(r.stderr.decode(errors='replace'))
  f.write(json.dumps({'page':i,'lines':json.loads(r.stdout.decode('utf-8-sig'))},ensure_ascii=False)+'\n');f.flush();print(i,flush=True)
