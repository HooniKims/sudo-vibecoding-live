from pathlib import Path
import subprocess,xml.etree.ElementTree as ET,json,sys
from pypdf import PdfReader
root=Path(__file__).resolve().parents[2]/'08_모션강의안';pdf=root/'발표대본_발표용.pdf';out=root/'brief/motion_check/v8_pdf';reader=PdfReader(pdf);print('PDF pages',len(reader.pages));assert len(reader.pages)==95
bad=[];words=0;footers=0
xml=subprocess.run(['pdftotext','-bbox','-enc','UTF-8',str(pdf),'-'],capture_output=True,check=True).stdout
(out/'text_bbox.html').write_bytes(xml);tree=ET.fromstring(xml);ns={'x':'http://www.w3.org/1999/xhtml'}
for num,page in enumerate(tree.findall('.//x:page',ns),1):
 w=float(page.attrib['width']);h=float(page.attrib['height']);ww=page.findall('.//x:word',ns);words+=len(ww)
 for word in ww:
  a=word.attrib
  if word.text==str(num) and float(a['yMin'])>800 and float(a['yMax'])<835:
   footers+=1;continue
  if float(a['xMin'])<35 or float(a['xMax'])>w-35 or float(a['yMin'])<30 or float(a['yMax'])>h-20:bad.append({'page':num,'text':word.text,'box':a})
# Every slide starts on its expected page after three class timetable pages.
missing=[]
for n in range(1,93):
 pn=n+(1 if n<=30 else 2 if n<=55 else 3);text=reader.pages[pn-1].extract_text();lines=text.strip().splitlines();first=next(x for x in lines if x.strip()!=str(pn))
 if first.split()[0] not in [str(n),f'{n:02}']:missing.append({'slide':n,'pdfPage':pn,'first':first})
assert not bad,bad[:5];assert not missing,missing
v={'pages':len(reader.pages),'a4':all(abs(float(p.mediabox.width)-595)<2 and abs(float(p.mediabox.height)-842)<2 for p in reader.pages),'wordCount':words,'intentionalPageNumberFooters':footers,'outsideMargins':bad,'missingSlideHeaders':missing,'manualReviewPages':[1,2,48,49,72,80,95]};(out/'pdf_validation.json').write_text(json.dumps(v,ensure_ascii=False,indent=2));print(v)
