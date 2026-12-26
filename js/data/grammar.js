/* 헷갈리는 문법 96문제 (8유형 × 12). 한 줄: 유형 | 문장(___ 빈칸) | 정답 | 틀린 보기 3개(;로 나눔) | 이유
   순서로 기록(S.vstats["g:번호"])을 남기니 새 문제는 맨 아래에만 더해요 */
window.GRAMMAR = `
관사|She wants to become ___ architect.|an|a;the;∅|직업을 하나의 자격으로 말할 때는 a/an을 써요. architect는 모음 소리로 시작해서 an이에요.
관사|The museum bought ___ painting last year, and the painting is now its star.|a|an;the;∅|처음 꺼내는 하나는 a, 다시 말할 때는 the예요.
관사|___ honesty is rarer than talent.|∅|An;A;The|일반적인 추상명사 앞에는 관사를 쓰지 않아요.
관사|___ honesty of her answer surprised the panel.|The|An;A;∅|of 뒤에서 '누구의 어떤 정직함'인지 정해지니까 the예요.
관사|It takes ___ hour to reach the site.|an|a;the;∅|hour는 h가 소리 나지 않아 모음으로 시작해요.
관사|He studied at ___ university in Busan, though I forget which one.|a|an;the;∅|university는 '유' 소리(자음)로 시작하고, 어느 곳인지 정해지지 않았어요.
관사|___ internet has changed how we argue.|The|An;A;∅|세상에 하나뿐인 것으로 여기는 internet에는 the를 써요.
관사|Most of ___ students in my class work part-time.|the|a;an;∅|most of 뒤에는 the나 소유격이 꼭 있어야 해요. (most students도 맞아요)
관사|She is ___ most careful editor I know.|the|a;an;∅|최상급 앞에는 the예요.
관사|We need ___ information, not opinions.|∅|a;an;many|information은 셀 수 없는 명사라 a도 many도 못 써요.
관사|The richer the city, ___ higher the rent.|the|a;an;∅|the 비교급, the 비교급: '~할수록 더 ~하다'예요.
관사|The gallery is open to ___ public.|the|a;an;∅|'일반 대중'은 the public으로 굳어진 표현이에요.
시제|I ___ in Seoul since 2015.|have lived|live;am living;lived|since로 과거부터 지금까지 이어지니 현재완료예요.
시제|The firm ___ its first shop in 1998.|opened|has opened;opens;had been opening|in 1998처럼 끝난 때가 나오면 과거형이에요.
시제|By the time we arrived, the talk ___.|had ended|has ended;ends;is ending|도착(과거)보다 더 먼저 끝난 일이라 과거완료예요.
시제|I'll call you when I ___ home.|get|will get;got;would get|when, if 같은 시간·조건절에서는 미래도 현재형으로 써요.
시제|By next June, she ___ the course.|will have finished|finished;has finished;had finished|미래의 어느 때까지 끝나 있을 일은 미래완료예요.
시제|This is the first time I ___ his work.|have seen|see;am seeing;will see|This is the first time 뒤에는 현재완료예요.
시제|Water ___ at 100°C at sea level.|boils|is boiling;boiled;has boiled|늘 그런 사실은 현재형이에요.
시제|They ___ for two hours when the power went out.|had been working|have been working;are working;work|과거 어느 때까지 계속되던 일은 과거완료진행이에요.
시제|Prices ___ sharply over the past five years.|have risen|rose up;rise;had risen|over the past five years는 지금까지의 기간이라 현재완료예요.
시제|I ___ him yesterday, so I know the news.|saw|have seen;had been seeing;see|yesterday는 끝난 때라 과거형이에요.
시제|While I ___ the report, the phone rang.|was writing|have written;am writing;write|과거에 진행 중이던 일은 과거진행이에요.
시제|She ___ the answer already, so don't tell her again.|knows|is knowing;has been knowing;was knowing|know 같은 상태 동사는 진행형으로 쓰지 않아요.
전치사|The decision depends ___ the budget.|on|of;from;to|depend on이에요.
전치사|We need to discuss ___ the schedule.|∅|about;on;over|discuss는 바로 목적어가 와요. about을 붙이지 않아요.
전치사|The city is known ___ its markets.|for|to;of;with|known for는 '~로 유명한'이에요.
전치사|She is responsible ___ the budget.|for|of;in;about|responsible for예요.
전치사|The two reports differ ___ each other.|from|of;for;by|differ from이에요.
전치사|There has been an increase ___ rent.|in|on;to;at|increase in + 늘어난 것이에요.
전치사|He insisted ___ paying for dinner.|on|to;for;in|insist on + -ing예요.
전치사|Please submit the form ___ Friday at the latest.|by|until;since;during|마감은 by, 계속되는 끝점은 until이에요.
전치사|The shop will stay open ___ midnight.|until|by;in;since|'~까지 계속'은 until이에요.
전치사|___ the meeting, two people walked out.|During|While;For;Among|during + 명사, while + 문장이에요.
전치사|I have worked here ___ three years.|for|since;during;from|기간의 길이는 for, 시작한 때는 since예요.
전치사|This approach is similar ___ ours.|to|with;as;than|similar to예요.
수 일치|The number of visitors ___ falling.|is|are;were;have been|the number of(~의 수)는 단수예요.
수 일치|A number of visitors ___ complained.|have|has;is;was|a number of(많은)는 복수예요.
수 일치|Each of the rooms ___ its own colour.|has|have;are having;were|each는 단수로 받아요.
수 일치|The equipment ___ old but reliable.|is|are;were;have been|equipment는 셀 수 없는 명사라 단수예요.
수 일치|The quality of these chairs ___ over time.|improves|improve;have improved;are improving|주어는 chairs가 아니라 quality예요.
수 일치|She gave me several useful ___.|pieces of advice|advices;advice;piece of advices|advice는 셀 수 없어서 pieces of로 세요.
수 일치|One of the main ___ is cost.|reasons|reason;reasoning;reason's|one of 뒤에는 복수 명사가 와요.
수 일치|Neither of the answers ___ correct.|is|be;being;have been|neither of는 격식 있는 글에서 단수로 받아요.
수 일치|There ___ too much furniture in this room.|is|are;were;have been|furniture는 셀 수 없는 명사예요.
수 일치|Ten years ___ a long time to wait.|is|are;were being;have|하나의 기간으로 보면 단수예요.
수 일치|We have had ___ problems than last year.|fewer|less;little;fewest|셀 수 있는 명사에는 fewer, 셀 수 없는 명사에는 less예요.
수 일치|Those who arrive late ___ outside.|wait|waits;is waiting;has waited|those who는 복수예요.
동사 형태|I look forward to ___ from you.|hearing|hear;heard;be heard|여기 to는 전치사라 뒤에 -ing가 와요.
동사 형태|She suggested ___ the meeting.|postponing|to postpone;postponed;for postponing|suggest 뒤에는 -ing예요.
동사 형태|He refused ___ the contract.|to sign|signing;sign;signed|refuse 뒤에는 to부정사예요.
동사 형태|The results were ___; nobody had expected them.|surprising|surprised;surprise;surprisingly|결과가 놀라움을 주니까 -ing예요.
동사 형태|I was ___ by the lack of evidence.|disappointed|disappointing;disappoint;disappointment|내가 느낀 감정이니까 -ed예요.
동사 형태|They made us ___ for an hour.|wait|to wait;waiting;waited|make + 사람 + 동사원형이에요.
동사 형태|The noise prevented me from ___.|sleeping|sleep;to sleep;slept|from 뒤에는 -ing예요.
동사 형태|The house ___ in 1920 is still standing.|built|building;was built;to build|'지어진' 집이라 과거분사가 뒤에서 꾸며요.
동사 형태|She is used to ___ alone.|working|work;worked;be working|be used to(익숙하다) 뒤에는 -ing예요.
동사 형태|He used to ___ here when he was young.|work|working;worked;be worked|used to(예전에 ~했다) 뒤에는 동사원형이에요.
동사 형태|It is worth ___ the original.|reading|to read;read;being read|worth 뒤에는 -ing예요.
동사 형태|___ from above, the city looks like a grid.|Seen|Seeing;To see;Saw|도시는 '보이는' 쪽이라 과거분사로 시작해요.
관계사|The town ___ I grew up has no cinema now.|where|which;that it;whose|뒤 문장이 완전하고 장소를 가리키니 where예요.
관계사|The town ___ we visited has no cinema.|which|where;whose;in which|visited의 목적어가 비어 있으니 which예요.
관계사|She is an artist ___ work I admire.|whose|who;which;whom|'그 사람의 작품'이라 whose예요.
관계사|___ matters most is trust.|What|That;Which one that;It|'~하는 것'이라는 주어는 What이에요.
관계사|He missed the train, ___ made him late.|which|that;what;it|앞 문장 전체를 받고 쉼표 뒤에는 which예요.
관계사|The people with ___ I work are kind.|whom|who's;that;which|전치사 바로 뒤에서 사람은 whom이에요.
관계사|This is the reason ___ I left.|why|which;what;how|reason 뒤에서 이유를 설명할 때는 why예요.
관계사|The study, ___ was published in May, is already famous.|which|that;what;where|쉼표로 덧붙이는 설명에는 that을 쓰지 않아요.
관계사|Everything ___ she said was true.|that|what;who;where|everything 뒤에는 that이에요.
관계사|The method by ___ they work is simple.|which|that;what;how|전치사 뒤에는 that이 아니라 which예요.
관계사|There was a time ___ letters took weeks.|when|which;what;whose|때를 가리키고 뒤 문장이 완전하니 when이에요.
관계사|She has two sons, both of ___ are teachers.|whom|them;who;that|쉼표로 두 문장을 이으려면 both of whom이에요. them이면 접속사가 필요해요.
연결어|___ the rain, the market was full.|Despite|Although;Despite of;However|despite + 명사예요. of를 붙이지 않아요.
연결어|___ it rained, the market was full.|Although|Despite;In spite of;However|although + 문장이에요.
연결어|The plan is cheap; ___, it is risky.|however|although;but;despite|세미콜론 뒤에서 두 문장을 이을 때는 however예요.
연결어|He was late ___ the traffic.|because of|because;since that;due|because of + 명사, because + 문장이에요.
연결어|I will not go ___ you come too.|unless|if;without;except|unless는 '~하지 않으면'이에요.
연결어|She spoke slowly ___ everyone could follow.|so that|in order to;so as to;for|so that + 문장이에요. in order to 뒤에는 동사원형이 와요.
연결어|Some critics loved it, ___ others walked out.|while|during;despite;whereas that|while은 두 가지를 대조할 때도 써요.
연결어|It was ___ a good idea that everyone copied it.|such|so;very;too|such a + 형용사 + 명사 + that이에요.
연결어|The test was ___ hard that half the class failed.|so|such;very;too|so + 형용사 + that이에요.
연결어|Not only the staff ___ the visitors were moved.|but also|and also;as well;or also|not only A but also B예요.
연결어|Bring a coat ___ it gets cold.|in case|in case of;unless;despite|in case + 문장, in case of + 명사예요.
연결어|___ having little money, they travelled widely.|Despite|Although they;But;However|despite 뒤에는 -ing도 올 수 있어요.
가정법|If I ___ you, I would wait.|were|am;will be;have been|지금과 다른 가정은 were예요.
가정법|If they had asked, I ___.|would have helped|will help;had helped;helped|과거와 다른 가정의 결과는 would have p.p.예요.
가정법|If she ___ earlier, she would have caught the train.|had left|left;would have left;has left|과거와 다른 가정에는 had p.p.예요.
가정법|I wish I ___ more time now.|had|have;will have;have had|지금 사실과 다른 바람은 과거형이에요.
가정법|I wish I ___ harder at school.|had studied|have studied;study;would study|지나간 일에 대한 아쉬움은 had p.p.예요.
가정법|Had I ___, I would have come.|known|know;knew;knowing|If I had known에서 if를 빼고 앞뒤를 바꾼 문장이에요.
가정법|The board recommended that he ___.|resign|resigns;resigned;will resign|recommend that 뒤에는 동사원형을 써요.
가정법|It is essential that every form ___ signed.|be|being;was;has|essential that 뒤에는 동사원형 be를 써요.
가정법|Without your help, we ___ failed last year.|would have|will have;had have;would|without은 '없었다면'이고, 작년 일이라 would have p.p.예요.
가정법|He talks as if he ___ everything, but he doesn't.|knew|know;will know;knowing|사실이 아닌 as if 뒤에는 과거형을 써요.
가정법|It's time we ___ home.|went|will go;gone;have gone|It's time 뒤 문장에는 과거형을 써요.
가정법|___ you need anything, call me.|Should|Would;Had;Will|If you should need에서 if를 뺀 격식 있는 표현이에요.
`.trim().split("\n").map((l, i) => { const [type, q, right, wrong, why] = l.split("|"); return { id: "g:" + i, type, q, right, wrong: wrong.split(";"), why }; });
