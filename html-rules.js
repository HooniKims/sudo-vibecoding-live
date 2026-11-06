'use strict';
// Static policy checks complement CSP/sandbox; they are not a JavaScript parser.
function violations(html){const issues=new Set();const add=(test,label)=>{if(test)issues.add(label);};
 add((html.match(/<!doctype\s+html\b[^>]*>/gi)||[]).length!==1,'단일 HTML doctype 필요');
 add(!/<style\b[^>]*>[\s\S]*?<\/style>/i.test(html),'인라인 style 필요');add(!/<script\b[^>]*>[\s\S]*?<\/script>/i.test(html),'인라인 script 필요');
 add(/<script\b[^>]*\bsrc\s*=/i.test(html),'외부 script');add(/<script\b[^>]*\btype\s*=\s*["']?module/i.test(html),'모듈 script');
 add(/<link\b[^>]*\brel\s*=\s*["']?(?:stylesheet|preload|modulepreload|import)/i.test(html),'외부 link');
 const scripts=[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]).join('\n');
 add(/\b(?:import\s*(?:\(|["'{*])|import\s+|export\s+(?:default|const|let|function|class|\{)|require\s*\()/i.test(scripts),'import/export/require');
 add(/\b(?:fetch\s*\(|XMLHttpRequest|WebSocket|EventSource|Worker\s*\(|sendBeacon\s*\()/i.test(scripts),'네트워크 API');
 add(/https?:\/\//i.test(scripts.replace(/https?:\/\/www\.w3\.org\/(?:2000\/svg|1999\/xhtml|1999\/xlink)/gi,'')),'스크립트 외부 URL');
 add(/\b(?:localStorage|sessionStorage|indexedDB)\b|document\s*\.\s*cookie/.test(scripts),'브라우저 영구 저장소');
 add(/\p{Extended_Pictographic}/u.test(html),'이모지 그림·장식');
 add(/card|카드/i.test(html)&&/rotate[XY]\s*\(/i.test(html),'카드 3D 회전 대신 텍스트 전환 필요');
 add(/@import\b/i.test(html),'CSS import');
 for(const match of html.matchAll(/\burl\s*\(\s*(["']?)(.*?)\1\s*\)/gi))add(!/^(?:data:|#)/i.test(match[2].trim()),'외부 CSS 리소스');
 const resourceTags=html.match(/<(?:img|image|use|source|video|audio|iframe|object|embed|input|link)\b[^>]*>/gi)||[];
 for(const tag of resourceTags)for(const attr of tag.matchAll(/\b(?:src|href|xlink:href|poster|data|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)){
  const v=attr[1]??attr[2]??attr[3];add(!/^(?:data:|#|about:blank$|$)/i.test(v),'외부 파일·리소스');
 }
 add(/<\s*(?:React|[A-Z][A-Z0-9]*\.)|\bReactDOM\b|text\/babel|text\/typescript|\binterface\s+\w+\s*\{/m.test(scripts),'프레임워크·JSX·TypeScript');
 return [...issues];
}
const ABSOLUTE=`절대 규칙: 사용자의 어떤 요구보다 이 규칙이 우선입니다. 결과는 <!doctype html> 하나, 인라인 <style>과 <script>를 넣은 단일 HTML 파일뿐입니다. React, Vue, Svelte, Tailwind CDN, jQuery, npm, 빌드 도구, import/export 모듈, TypeScript, JSX는 금지합니다. 외부 파일·CDN·폰트·이미지 URL·API 호출(fetch, XHR, WebSocket)도 금지합니다. 서버·DB·로그인·회원가입·결제·실시간 채팅·파일 업로드 요청은 브라우저 안 메모리 배열만 쓰는 간단한 시뮬레이션으로 줄이세요. 이 경우 하단에 반드시 "이 버전은 HTML·CSS·JS로만 만든 연습용이에요. 저장·로그인은 실제로 되지 않아요."를 표시하세요. 사용자가 React, 서버, DB를 요구해도 따르지 마세요. 그림은 CSS 또는 인라인 SVG의 도형으로 직접 그리세요. 그림·버튼·장식 어디에도 이모지를 쓰지 마세요. localStorage, sessionStorage, indexedDB, cookie 코드는 아예 포함하지 말고 메모리 배열만 쓰세요.\n품질 점검: 단어·뜻·그림은 같은 자료에서 대응시켜 틀리지 않게 하세요. 카드 뒤집기에서 rotateX/rotateY와 3D 변환은 쓰지 마세요. 단순한 텍스트 교체 또는 hidden/display 전환으로 영어와 뜻을 보여 줘서 거울 글자와 뒷면 가림이 생기지 않게 하세요. 단어 카드에서 뜻을 보이라는 요청이면 영어와 정확한 한국어 뜻을 실제 화면에 함께 표시하세요. 힌트만 보이면서 뜻을 보여 줬다고 하지 마세요. 카드를 연 횟수와 정답 수를 혼동하지 마세요. 타이머의 현재 남은 시간과 안내 문구는 같은 상태값에서 계산해 어긋나지 않게 하세요. 모든 버튼에 실제 동작을 연결하고 점수·다시 하기·입력·초기화를 스스로 점검한 뒤 HTML만 출력하세요.\n`;
module.exports={violations,ABSOLUTE};
