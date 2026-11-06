'use strict';
function reason(text){if(/(?:0\d{1,2}[-.\s]?\d{3,4}[-.\s]?\d{4}|\d{6}[-\s]?[1-8]\d{6})/.test(text))return '전화번호·주민번호는 넣지 말아 주세요. 가상의 정보로 바꿔 주세요.';if(/(?:살인|자살|자해|폭탄|음란|포르노|성폭력|강간|성관계|혐오|인종차별|개인정보\s*수집|비밀번호\s*수집|해킹|디도스|피싱|시험\s*(?:부정|정답\s*유출)|몰래\s*정답)/i.test(text.normalize('NFKC')))return '이 요청은 수업에서 만들 수 없어요. 공부·생활에 도움이 되는 앱을 부탁해 주세요.';return null;}
module.exports={reason};
