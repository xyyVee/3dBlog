import {loadSite} from '../scripts/site.mjs'
export const previewEdition=typeof document==='undefined'?'':document.querySelector?.('meta[name="yy-preview"]')?.content||'';
export const identity=typeof SITE==='undefined'?loadSite(new URL('../',import.meta.url)):SITE;
export const islesKey=identity.shortName.toLowerCase()+'.isles.'+(previewEdition?'preview.v2.'+previewEdition+'.':'');
export const localeParams=new URLSearchParams(typeof location==='undefined'?'':location.search);
export const language=(()=>{
 let cached;
 try{cached=localStorage.getItem(islesKey+'lang')}catch{}
 const lang=localeParams.get('lang')||cached;
 return identity.locales.includes(lang)?lang:identity.defaultLocale
})();
const localeIndex=['zh','ja','ko','en'].indexOf(language);
const localeWords=new Map();
const localeRows=`
结束对话|会話を終える|대화 종료|End conversation
边牧|ボーダーコリー|보더콜리|Border collie
缅因猫|メインクーン|메인쿤|Maine Coon
银灰猫|シルバータビー|실버 태비|Silver tabby
关于这只白猫|この白猫について|이 하얀 고양이 이야기|About this white cat
关闭提示|メモを閉じる|안내 닫기|Close note
我已经尽力了，但是 AI 好像根本听不懂我的要求。如果你有好的 3D 生成建议，可以告诉我吗？|精いっぱい頑張ったけど、どうも AI には私の注文が伝わらないみたい。3D モデル生成のコツがあれば、教えてもらえませんか？|최선을 다했는데 AI가 제 말을 도통 못 알아듣나 봐요. 3D 모델을 잘 만드는 팁이 있다면 알려 주실래요?|I tried my best, but I don’t think the AI understood what I wanted. Got any tips for generating a better 3D model? I’d love to hear them!
公开留言|公開でコメント|공개 댓글 남기기|Post publicly
银渐层的 3D 生成建议|シルバーシェーデッドの猫の 3D モデル生成について|실버 셰이디드 고양이 3D 모델 생성 제안|3D modeling tips for the silver shaded cat
银渐层|シルバーシェーデッド|실버 셰이디드|Silver shaded cat
请打开新版预览。|新版のプレビューを開いてください。|새 미리보기를 열어 주세요.|Open the updated preview.
双岛实景|双島の風景|두 섬의 풍경|Twin Isles
海湾微光|海辺の灯り|만의 불빛|Bay Lights
双岛海湾|双島の入り江|두 섬의 바다|Twin Isles Bay
三维场景。拖动转向，方向键调整视角，空格播放，回车进入场景或打开内容。|ドラッグか矢印キーで視点を調整。スペースで再生、Enterで入るか開きます。|드래그나 방향키로 시점을 바꾸고 스페이스로 재생하세요. Enter로 들어가거나 엽니다.|Drag or use arrows to look around. Space plays, Enter visits a place or opens an item.
双岛|双島|두 섬|Twin Isles
区|区|구역|zone
作品码头|作品ふ頭|작품 부두|Project Pier
退出近看|拡大を終了|확대 종료|Exit close-up
暂停|一時停止|일시 정지|Pause
调整倍率|倍率を調整|배율 조절|Zoom level
放大|拡大|확대|Zoom in
缩小|縮小|축소|Zoom out
重置视角|視点を戻す|시점 초기화|Reset view
箱位|コンテナ位置|컨테이너 위치|Position
集装箱定位|コンテナを探す|컨테이너 찾기|Locate container
选择项目箱|作品コンテナを選ぶ|프로젝트 컨테이너 선택|Select a project
看单箱|単体で見る|하나만 보기|Isolate
双岛全景|双島に戻る|두 섬 전경|Both islands
跳过动画|スキップ|건너뛰기|Skip
灯塔书屋|灯台文庫|등대 서재|Lighthouse Library
海边别墅|海辺の別荘|바닷가 별장|Seaside Villa
海湾昼夜|入り江の時間|하루의 시간|Time of day
自动昼夜 · 48 秒一轮|自動 · 48秒周期|자동 · 48초 주기|Auto cycle · 48 seconds
自动|自動|자동|Auto
停在白天|昼に固定|낮 고정|Keep daylight
白天|昼|낮|Day
停在黄昏|夕方に固定|노을 고정|Keep dusk
黄昏|夕方|노을|Dusk
停在夜晚|夜に固定|밤 고정|Keep night
夜晚|夜|밤|Night
动画速度|再生速度|재생 속도|Speed
关闭动效|動きを止める|동작 끄기|Stop motion
动效开|動きあり|동작 켬|Motion on
语言|言語|언어|Language
项目轮播|作品の自動表示|작품 순환|Project rotation
正在吊运|運搬中|운반 중|In transit
暂停巡航|巡回を止める|순회 정지|Pause rotation
静态预览 · 打开文字目录阅读|静止画 · 目次から読む|정적 미리보기 · 목차에서 읽기|Still preview · Open the index to read
文字目录|目次|목차|Index
升级换装|昇格・着替え|승급 및 새 유니폼|New uniform
装货|積み込み|적재|Load
加薪|昇給|인상|Raise
开除|解雇|해고|Dismiss
双岛邮局|双島郵便局|두 섬 우체국|Twin Isles Post
来自{船名}号船长|{船名} 号の船長より|{船名}호 선장 드림|From the captain of {船名}
航道警告信|航路の警告状|항로 경고장|Fairway warning
嘟——刚才差点撞上你的镜头！|ボーッ！カメラにぶつかるところだったよ！|뿌우! 카메라에 부딪힐 뻔했어요!|Toot! I almost hit your camera!
下次路过，记得给 {船名} 号让条航道吧。|次は {船名} 号に道をあけてね。|다음엔 {船名}호가 지나갈 길을 비워 주세요.|Next time, leave a little room for {船名} to sail by.
顺便问一句，你喜欢这个网站吗？|ところで、このサイトは気に入った？|그런데 이 사이트가 마음에 드나요?|By the way, do you like this site?
喜欢|好き|좋아요|I like it
不太喜欢|いまいち|아쉬워요|Not really
开玩笑的，尊重你的选择，有什么建议吗？|冗談だよ。ちゃんと選んだ通りにしたよ。何か提案はある？|농담이에요. 선택을 존중해요. 어떤 점을 개선하면 좋을까요?|Just kidding! I respect your choice. Any suggestions?
写给船长…|船長へのひとこと…|선장에게 한마디…|A note for the captain…
发送建议|提案を送る|의견 보내기|Send suggestion
收起信件|手紙をしまう|편지 접기|Fold letter
离线预览，投票和建议无法发送。|オフラインのため投票や提案は送信できません。|오프라인이라 투표와 의견을 보낼 수 없어요.|Offline preview. Votes and notes cannot be sent.
收起信件或发送建议时，才会记录你的选择。|手紙を閉じるか、提案を送ると投票が確定します。|편지를 닫거나 의견을 보내면 투표가 확정돼요.|Your vote counts when you close the letter or send a suggestion.
每天只能投一次票。|投票は1日1回です。|하루 한 번 투표할 수 있어요.|One vote per day.
谢谢，已收到今天的投票。|本日の投票を受け付けました。ありがとう！|오늘의 투표를 받았어요. 고마워요!|Thanks for voting today!
今天已投票，明天再来吧。|本日は投票済みです。また明日！|오늘은 이미 투표했어요. 내일 다시 만나요!|You’ve voted today. See you tomorrow!
页面已更新，请刷新。|ページが更新されました。再読み込みしてください。|페이지가 업데이트됐어요. 새로고침해 주세요.|The page has changed. Please reload.
这张票已不能留言。|この投票にはもうメッセージを送れません。|이 투표에는 더 이상 의견을 남길 수 없어요.|This vote is closed for comments.
暂时无法连接邮局，请稍后再试。|郵便局につながりません。後でお試しください。|우체국에 연결할 수 없어요. 잠시 후 다시 시도해 주세요.|The post office is offline. Try again later.
正在寄出…|送信中…|보내는 중…|Sending…
投票未确认，请重新点击。|投票を確認できません。もう一度押してください。|투표가 확인되지 않았어요. 다시 눌러 주세요.|Vote unconfirmed. Tap again to retry.
船长收到你的建议了，谢谢！|船長に届いたよ。ありがとう！|선장이 의견을 받았어요. 고마워요!|The captain got your note. Thank you!
建议未发送，请稍后重试。|送信できません。後でお試しください。|의견을 보내지 못했어요. 다시 시도해 주세요.|Your note was not sent. Please try again.
全部目录|総目次|전체 목록|Full index
关闭目录|目次を閉じる|목차 닫기|Close index
搜索标题、分类或编号|タイトル・分類・番号で検索|제목, 분류, 번호 검색|Search title, category or number
展开文章导航|記事一覧を開く|글 목록 열기|Open navigation
目录|目次|목차|Contents
收起侧栏|サイドバーを閉じる|사이드바 닫기|Close sidebar
文章导航|記事ナビ|글 탐색|Article navigation
收起文章导航|記事一覧を閉じる|글 목록 닫기|Close navigation
文章目录|記事一覧|글 목록|All posts
侧栏搜索文章|サイドバーで記事を検索|사이드바에서 글 검색|Search posts in sidebar
搜索标题或正文|タイトル・本文で検索|제목 또는 본문 검색|Search title or text
上一篇|前の記事|이전 글|Previous
下一篇|次の記事|다음 글|Next
关闭内容，返回场景|閉じて風景に戻る|닫고 장면으로 돌아가기|Close and return
返回场景|風景へ|돌아가기|Back
请启用 JavaScript 后打开双岛。|JavaScriptを有効にしてください。|JavaScript를 켜 주세요.|Please enable JavaScript.
搜索文章标题或正文|記事タイトル・本文で検索|글 제목 또는 본문 검색|Search title or text
搜索文章|記事を検索|글 검색|Search posts
文章分类|記事の分類|글 분류|Category
发表年份|公開年|발행 연도|Year
全部年份|すべての年|모든 연도|All years
重置|リセット|초기화|Reset
上一页|前へ|이전|Previous
跳转到页码|ページ指定|페이지 이동|Go to page
下一页|次へ|다음|Next
书桌上的小物|机の上の小物|책상 위 소품|Desk objects
给绿植浇水|水をあげる|물 주기|Water the plant
开灯|点灯|불 켜기|Turn on
泡咖啡或茶|飲み物をいれる|커피나 차 우리기|Make coffee or tea
杯中饮品|飲み物|음료|Drink
咖啡|珈琲|커피|Coffee
热茶|紅茶|따뜻한 차|Hot tea
喝一口|一口飲む|한 모금|Sip
吃一块曲奇|クッキーを食べる|쿠키 먹기|Eat a cookie
近景|近景|근경|Close
巨臂|クレーン|크레인|Crane
俯瞰|俯瞰|조감도|Above
取卡|カードを取る|카드 꺼내기|Take card
翻页|ページをめくる|페이지 넘기기|Turn page
取箱|取り出す|꺼내기|Retrieve
没有找到相关内容。试试「屋檐下」或「实验室」。|見つかりません。「軒下」か「実験室」で検索してみてください。|검색 결과가 없어요. ‘처마 아래’ 또는 ‘실험실’을 검색해 보세요.|No results. Try “Under One Roof” or “Lab”.
示例|サンプル|예시|Sample
送回原位|元に戻す|제자리에 놓기|Return
开启动效|動かす|동작 켜기|Start motion
动效关|停止中|동작 끔|Motion off
取箱阅读|取り出して読む|꺼내서 읽기|Open project
继续巡航|巡回を再開|순회 재개|Resume rotation
项目列表|作品一覧|작품 목록|Projects
巡航暂停|巡回停止中|순회 멈춤|Paused
换箱中|入替中|교체 중|Switching
继续|再開|계속|Play
收起箱位|位置を閉じる|위치 닫기|Hide position
选择箱位|位置を選ぶ|위치 선택|Find a box
拖动平移，加减缩放，Esc 返回。|ドラッグで移動、＋−で拡大縮小、Escで戻る。|드래그로 이동, +/-로 확대 및 축소, Esc로 돌아가세요.|Drag to pan. Zoom with +/−. Esc returns.
灯塔书屋。目录已展开，按斜杠搜索，点标题翻页阅读。|灯台文庫の目次。/で検索、タイトルで記事を開く。|등대 서재 목차입니다. /로 검색하고 제목을 눌러 읽으세요.|Lighthouse Library. Press / to search, then select a title.
双岛海湾。拖动调整视角，点击地标进入。滚轮或双指可以放大。|ドラッグで視点移動。建物を選んで入り、ホイールかピンチで拡大。|드래그로 시점을 바꾸고 건물을 눌러 들어가세요. 스크롤이나 두 손가락으로 확대하세요.|Drag to look around. Click a landmark to enter. Scroll or pinch to zoom.
码头工人|港の作業員|부두 직원|Dockworker
无人值班，无法装箱|作業員がいないため積み込めません|직원이 없어 적재할 수 없어요|No crew available to load
货已装满|満載です|가득 찼어요|Truck full
装一箱货|荷物を積む|상자 싣기|Load a crate
呼叫 {船名} 号|{船名} 号を呼ぶ|{船名}호 부르기|Call {船名}
惊动海鸥|カモメを驚かす|갈매기 놀래기|Startle the gulls
回车进入|Enterで入る|Enter로 입장|Enter to visit
点击进入|クリックで入る|눌러서 입장|Click to visit
加薪成功！|昇給したよ！|급여가 올랐어요!|Raise granted!
今天已离岗|今日は退勤しました|오늘은 퇴근했어요|Gone for today
没有工人在岗，无法装箱|作業員がいないため積み込めません|근무자가 없어 적재할 수 없어요|No crew on duty. Loading unavailable.
已装上|積み込み済み|적재 완료|Loaded
箱|箱|상자|crate(s)
人在岗|人勤務中|명 근무 중|on duty
关灯|消灯|불 끄기|Turn off
请打赏|応援する|응원하기|Leave a tip
去 GitHub 点颗 Star|GitHub でスターを贈る|GitHub에서 별 남기기|Star on GitHub
台灯已打开|ライトをつけました|조명을 켰어요|Lamp on
台灯已关闭|ライトを消しました|조명을 껐어요|Lamp off
盘里还剩|残り|남은 쿠키|Left on the plate
块曲奇|枚|개|cookie(s)
泡了一杯柠檬茶|レモンティーが入りました|레몬차를 우렸어요|Lemon tea is ready
手冲咖啡已泡好|珈琲が入りました|커피를 내렸어요|Pour-over coffee is ready
绿植浇好水了|水やり完了|물을 줬어요|Plant watered
喝了一口|ひと口飲みました|한 모금 마셨어요|Took a sip
杯子空了|カップは空です|잔이 비었어요|Cup empty
台灯随昼夜自动开关|時間に合わせて自動点灯|시간에 맞춰 자동 점등|Lamp follows daylight
寻找书名|本を探す|책 찾기|Finding book
从书架取书|本を取る|책 꺼내기|Taking book
摊开书页|本を開く|책 펼치기|Opening book
开始阅读|読み始める|읽기 시작|Read
摘下卡片|カードを外す|카드 떼기|Taking card
展开收藏|コレクションを開く|모음 열기|Opening collection
放回上一箱|前の箱を戻す|이전 상자 놓기|Returning crate
沿轨定位|レール上を移動|레일 이동|Aligning
锁定箱位|位置を固定|위치 고정|Locking on
已开箱|開封済み|개봉 완료|Open
提箱|持ち上げる|들어 올리기|Lifting
吊运|運搬|운반|Moving
落箱|降ろす|내리기|Lowering
送上阅读台|閲覧台へ|열람대로 이동|Delivering
开箱|開封|개봉|Opening
目标超出机械臂行程|アームの範囲外です|크레인 범위를 벗어났어요|Beyond crane reach
灯 塔 书 屋|灯 台 文 庫|등 대 서 재|Lighthouse Library
切换到 50 本|50冊に切替|50권으로 전환|Show 50 books
切换到 246 本|246冊に切替|246권으로 전환|Show 246 books
年|年|년|
项目手记|開発記録|개발 일지|Project notes
项目|作品|작품|Projects
全部|すべて|전체|All
找到|検索結果|검색 결과|Found
篇|件|편|posts
本演示|冊デモ|권 미리보기|sample books
共|全|총|Total
没有找到文章|記事が見つかりません|글을 찾지 못했어요|No posts found
清除筛选|絞り込みを解除|필터 지우기|Clear filters
第|第|제|No.
架|棚|서가|shelf
藏书目录|蔵書目録|장서 목록|Book index
随笔|エッセイ|수필|Essay
生活|暮らし|일상|Life
度假岛|休暇の島|휴양 섬|Holiday Island
屋檐下|軒下|처마 아래|Under One Roof
博客|ブログ|블로그|Blog
技术与思考|技術と考察|기술과 생각|Tech and ideas
主岛|本島|본섬|Main Island
产品与实验|製品と実験|제품과 실험|Products and experiments
独立产品|自主制作|개인 제품|Indie product
查看项目|作品を見る|작품 보기|View project
实验室|実験室|실험실|Lab
进入实验|試してみる|실험 시작|Try it
阅读文章|記事を読む|글 읽기|Read post
技术|技術|기술|Tech
思考|考察|생각|Ideas
相册|写真集|앨범|Album
翻看相册|写真を見る|앨범 보기|View album
漫画|マンガ|만화|Comic
看漫画|マンガを読む|만화 보기|Read comic
读随笔|エッセイを読む|수필 읽기|Read essay
上午|午前|오전|Morning
下午|午後|오후|Afternoon
周六|土曜|토요일|Saturday
周日|日曜|일요일|Sunday
成人票|大人|성인|Adult
儿童票|子ども|어린이|Child
已售罄|売り切れ|매진|Sold out
无此组合|組み合わせなし|조합 없음|Unavailable
一张船票由日期、票种和时段共同决定。先选上午，观察哪些选项变灰。再给 04 号票补库存，看看能多出哪些选择。|乗船券は日付、券種、時間帯で決まります。午前を選んで無効になる項目を確認し、04番の在庫を増やしてみましょう。|승선권은 날짜, 종류, 시간대로 정해져요. 오전을 고르고 비활성화된 항목을 확인한 뒤 04번을 추가해 보세요.|A ticket combines a date, fare and time. Select morning and see which options turn gray. Then restock ticket 04 and check what becomes available.
给 04 号票补 1 张库存|04番を1枚補充|04번 표 한 장 추가|Add one ticket to 04
再次点击已选项可取消。每次试选都会替换同一行的选择，再检查其他条件和余票。|再度タップで解除。各候補は同じ行の選択と入れ替え、他の条件と残席を確認します。|다시 누르면 해제돼요. 같은 줄의 선택을 바꾸고 다른 조건과 잔여 수량을 확인합니다.|Tap again to deselect. Each trial replaces the choice in that row and checks the other options and remaining stock.
日期|日付|날짜|Date
票种|券種|종류|Fare
时段|時間帯|시간|Time
可选票号|選べる券|가능한 표|Available tickets
当前组合已售罄。取消一个条件再试试。|この組み合わせは売り切れです。条件を一つ外してください。|이 조합은 매진이에요. 조건 하나를 해제해 보세요.|Sold out. Remove one condition and try again.
余|残り|잔여|Remaining
张|枚|장|
售罄|売り切れ|매진|Sold out
接管方式|取り込み|처리 방식|Capture
系统代理|システムプロキシ|시스템 프록시|System proxy
路由模式|経路設定|라우팅|Routing
规则|ルール|규칙|Rules
全局|全体|전체|Global
聊天可以正常收发，远程连接却超时。试着把接管方式切换到 TUN，观察两条请求的路径。|チャットは届きますがリモート接続がタイムアウトします。TUNに切り替えて2つの経路を見てみましょう。|채팅은 되는데 원격 연결은 시간 초과예요. TUN으로 전환해 두 경로를 살펴보세요.|Chat works, but the remote connection times out. Switch to TUN and compare both routes.
这是一个简化的离线模型，只计算示例请求。它不会访问网络或更改设备设置。|オフラインの簡易モデルです。通信や端末設定の変更は行いません。|예시 요청만 처리하는 오프라인 모델입니다. 네트워크나 기기 설정에 접근하지 않아요.|This offline model simulates example requests. It never uses your network or changes device settings.
聊天请求|チャット|채팅 요청|Chat request
远程连接|リモート接続|원격 연결|Remote connection
远程客户端忽略系统代理|リモートクライアントがシステムプロキシを無視|원격 클라이언트가 시스템 프록시 무시|Remote client ignores system proxy
遗漏远程域名规则|リモート用ドメインルールなし|원격 도메인 규칙 누락|Omit remote domain rule
允许示例服务直连|サンプルへ直接接続を許可|예시 서비스에 직접 연결 허용|Allow direct access to demo service
模拟 DNS 故障|DNS障害を再現|DNS 오류 시뮬레이션|Simulate DNS failure
模拟远程心跳丢失|ハートビートの消失を再現|하트비트 손실 시뮬레이션|Simulate a lost heartbeat
双岛 · 阳光下的海湾|双島 · 陽光の入り江|두 섬 · 햇살 아래 바다|Twin Isles · The sunlit bay
海岬 · 夜里的灯塔书屋|岬 · 夜の灯台文庫|곶 · 밤의 등대 서재|Headland · The library at night
海滩 · 日落时的度假别墅|浜辺 · 夕日の別荘|해변 · 해 질 녘 별장|Beach · The villa at sunset
示例相册 · 海湾的三张风景明信片|サンプル写真集 · 入り江の絵はがき3枚|예시 앨범 · 바다 풍경 엽서 세 장|Sample album · Three postcards from the bay
上一张|前へ|이전|Previous
下一张|次へ|다음|Next
点击画面放大或还原|画像をタップして拡大・縮小|눌러서 확대 또는 복원|Tap to zoom in or out
放大漫画|マンガを拡大|만화 확대|Zoom in
还原漫画|元のサイズへ|원래 크기로|Zoom out
返回目录|目次へ|목차로|Index
关闭文章，返回目录|閉じて目次へ|닫고 목차로|Close and return to index
本篇章节|この記事の章|이 글의 목차|On this page
关于我|自己紹介|소개|About me
你好，欢迎来我的双岛。|こんにちは、私の双島へようこそ。|안녕하세요. 저의 두 섬에 오신 걸 환영해요.|Hello and welcome to my twin islands.
看项目|作品を見る|작품 보기|Projects
读手记|記録を読む|일지 읽기|Read notes
相关项目|関連作品|관련 작품|Related project
下一个项目|次の作品|다음 작품|Next project
另一个实验|別の実験|다른 실험|Other lab
下一则漫画|次のマンガ|다음 만화|Next comic
未进入代理内核，直接连接|プロキシを経由せず直接接続|프록시 없이 직접 연결|Direct connection outside the proxy
已接管 → 全局选择 PROXY|取り込み → 全体設定で PROXY|처리 → 전체 PROXY|Captured → Global PROXY
远程域名规则遗漏 → 兜底 DIRECT|ドメインルールなし → 既定の DIRECT|도메인 규칙 누락 → 기본 DIRECT|Missing domain rule → Fallback DIRECT
命中域名规则 → PROXY|ドメイン一致 → PROXY|도메인 일치 → PROXY|Domain rule matched → PROXY
准备|準備|준비|Ready
接管|取り込み|처리|Capture
选路|経路選択|경로 선택|Routing
建连|接続|연결|Connect
传输|転送|전송|Transfer
结果|結果|결과|Result
等待发送|送信待ち|전송 대기|Pending
进入代理内核|プロキシへ|프록시 진입|Entered proxy
绕过系统代理|プロキシをバイパス|프록시 우회|Bypassed system proxy
无响应，等待超时|応答なし、時間切れ待ち|응답 없음, 시간 초과 대기|No response, awaiting timeout
已返回示例 IP|IPを取得|예시 IP 반환|Demo IP returned
解析超时 · 尚未建连|名前解決タイムアウト · 未接続|이름 확인 시간 초과 · 미연결|DNS timeout · No connection
连接无响应，等待超时|接続応答なし、時間切れ待ち|연결 응답 없음, 시간 초과 대기|No connection response, awaiting timeout
连接超时 · DIRECT 不可达|接続タイムアウト · DIRECT 到達不可|연결 시간 초과 · DIRECT 접근 불가|Connection timeout · DIRECT unreachable
握手|ハンドシェイク|핸드셰이크|handshake
请求|リクエスト|요청|request
已握手，心跳响应丢失|接続後のハートビート応答なし|연결 후 하트비트 응답 손실|Handshake complete, heartbeat lost
心跳超时 · 长连接中断|応答タイムアウト · 接続切断|하트비트 시간 초과 · 연결 끊김|Heartbeat timed out · Connection lost
连接保持，心跳往返|接続維持、応答あり|연결 유지, 하트비트 정상|Connected, heartbeat received
回复持续返回|返信を受信中|답변 수신 중|Receiving replies
远程通道保持连接|リモート接続を維持|원격 연결 유지|Remote link active
聊天回复完成|返信完了|채팅 응답 완료|Reply complete
样书|見本|견본|Sample
书架交互样书|本棚操作の見本|책장 체험용 견본|Sample book
这本书只用于演示书架交互。正式书屋里没有这篇文章。|本棚操作の見本です。通常の文庫にはありません。|책장 체험용으로 실제 서재에는 없는 글이에요.|This sample only appears in the demo library.
册|巻|권|volume
关闭文章可返回原来的目录页。还可以按关键词、年份和分类寻找另一本书。|閉じると元の目次に戻ります。キーワード、年、分類でも検索できます。|닫으면 원래 목차로 돌아가요. 키워드, 연도, 분류로 검색할 수 있어요.|Close to return to the same index page. Search by keyword, year or category for another book.
本阅览演示|冊デモ|권 미리보기|book demo
引擎里的光|エンジンの光|엔진의 빛|Light in the engine
海面的颜色|海の色|바다의 색|The color of the sea
一封异步信|非同期の手紙|비동기 편지|An asynchronous letter
划过海湾的船|入り江の船|바다를 가로지르는 배|Across the bay
读懂堆栈|スタックを読む|스택 읽기|Reading the stack
漫长的一帧|長い一コマ|긴 한 프레임|One long frame
灯塔的玻璃|灯台のガラス|등대의 유리|Lighthouse glass
海风和阴影|海風と影|바람과 그림자|Sea breeze and shadows
取书的手势|本を取る手|책 꺼내는 손|Picking up a book
一本书的厚度|本の厚さ|책의 두께|A book’s thickness
记录一个原型|試作の記録|시제품 기록|A prototype diary
本地优先|ローカル優先|로컬 우선|Local first
字体与行距|書体と行間|글꼴과 행간|Type and leading
怎么选颜色|色の選び方|색 고르기|Choosing colors
岛上的时间|島の時間|섬의 시간|Island time
第一次上线|初公開|첫 출시|First launch
我的工具箱|私の道具箱|나의 도구함|My toolbox
海边的清晨|海辺の朝|바닷가의 아침|Morning by the sea
分支与合并|ブランチとマージ|분기와 병합|Branch and merge
选中一朵云|雲を選ぶ|구름 고르기|Selecting a cloud
交互的分寸|操作の加減|상호작용의 균형|Interaction in balance
界面的节奏|画面のリズム|화면의 리듬|Interface rhythm
一次重构|リファクタリング|리팩터링|A refactor
小小的缓存|小さなキャッシュ|작은 캐시|A little cache
翻动书页|ページをめくる|책장 넘기기|Turning pages
远处的星光|遠い星の光|먼 별빛|Distant starlight
我的第一张图|最初の一枚|첫 그림|My first picture
寻找灵感|ひらめきを探す|영감 찾기|Finding inspiration
航线与坐标|航路と座標|항로와 좌표|Routes and coordinates
跟随镜头|カメラを追う|카메라 따라가기|Following the camera
移动端手势|モバイル操作|모바일 제스처|Mobile gestures
漫游与停留|散策と休息|산책과 휴식|Wander and pause
标题的长度|題名の長さ|제목의 길이|Title length
把代码写短|短いコード|짧은 코드|Shorter code
拆解一段动画|動きの分解|동작 분석|Inside an animation
怎样写文档|文書の書き方|문서 작성법|Writing documentation
日常的观察|日々の観察|일상 관찰|Daily observations
整理桌面|机を片付ける|책상 정리|A tidy desk
保留空白|余白を残す|여백 두기|Leaving space
讲一个故事|物語を語る|이야기 들려주기|Telling a story
如何做减法|引き算のコツ|덜어내는 법|Simplifying
一颗小白点|小さな白い点|작은 흰 점|A tiny white dot
小船的涟漪|小舟の波紋|배의 물결|Ripples
写给明年的信|来年への手紙|내년으로 보내는 편지|A letter to next year
问题与答案|問いと答え|질문과 답|Questions and answers
海湾的夜晚|夜の入り江|밤바다|Night in the bay
最后一盏灯|最後の灯り|마지막 등불|The last light
`.trim().split('\n');
if(typeof CONTENT_LABELS!=='undefined')localeRows.push(...CONTENT_LABELS);
for(const row of localeRows){
 const parts=row.split('|');
 if(parts.length!==4||localeWords.has(parts[0]))throw Error('Invalid locale row '+parts[0]);
 localeWords.set(parts[0],parts[localeIndex])
}
const phrasePattern=new RegExp([...localeWords.keys()].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g');
export function tr(s){
 if(!localeIndex)return s;
 if(!localeWords.has(s))localeWords.set(s,s.replace(phrasePattern,key=>localeWords.get(key)));
 return localeWords.get(s)
}
export function localizePage(saveState){
 const q=document.querySelectorAll.bind(document);
 document.documentElement.lang=language==='zh'?'zh-CN':language;
 if(localeIndex){
  document.title=tr(document.title);
  const tree=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  for(let n=tree.nextNode();n;n=tree.nextNode()){
   if(!n.parentElement.closest('script,style,.locale')&&/[一-鿿]/.test(n.data))n.data=tr(n.data)
  }
  for(const el of q('[aria-label],[placeholder],[title],[alt]')){
   for(const name of ['aria-label','placeholder','title','alt']){
    if(el.hasAttribute(name))el.setAttribute(name,tr(el.getAttribute(name)))
   }
  }
 }
 for(const el of q('#shipMail .postmark span,#mailMessage')){
  for(const node of el.childNodes)if(node.nodeType===3)node.data=node.data.replaceAll('{船名}',()=>identity.signText)
 }
 for(const select of q('.locale select')){
  for(const opt of [...select.options])if(!identity.locales.includes(opt.value))opt.remove();
  if(select.options.length===1)select.closest('.locale').hidden=true;
  select.value=language;
  select.previousElementSibling.textContent={zh:'中',ja:'日',ko:'한',en:'EN'}[language];
  select.onchange=()=>{
   try{localStorage.setItem(islesKey+'lang',select.value)}catch{}
   const url=new URL(location.href);
   url.searchParams.set('lang',select.value);
   const state=saveState();
   for(const [key,value] of Object.entries(state))url.searchParams.set(key,value);
   location.replace(url.href)
  }
 }
 const clean=new URL(location.href);
 if(previewEdition)clean.searchParams.delete('lang');
 for(const key of ['backTo','reading','sky','rate','paused','indexOpen'])clean.searchParams.delete(key);
 try{history.replaceState(null,'',clean)}catch{}
}
