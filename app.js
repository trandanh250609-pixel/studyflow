const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
let docs = [], activeDoc = null, quiz = [], answers = [], current = 0, timerId = null, secondsLeft = 0, lastQuiz = [], pendingAnswerKey = "", availableAIProviders = [];
const typeNames = {mcq:"TRẮC NGHIỆM",tf:"ĐÚNG / SAI",short:"TRẢ LỜI NGẮN",essay:"TỰ LUẬN"};
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove("show"),3200)}
function save(){try{localStorage.setItem("studyflow_docs",JSON.stringify(docs))}catch(e){toast("Bộ nhớ trình duyệt đã đầy. Hãy giảm số lượng tài liệu.");}}
function load(){try{docs=JSON.parse(localStorage.getItem("studyflow_docs")||"[]")}catch{docs=[]}renderDocs()}
function showPage(name){$$(".page").forEach(p=>p.classList.remove("active"));$("#"+name+"Page").classList.add("active");$$(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===name));$("#pageName").textContent=({dashboard:"Tổng quan",library:"Tài liệu của tôi",practice:"Luyện tập",quiz:"Đang luyện tập",result:"Kết quả"})[name]||name;if(typeof applyLanguage==="function")applyLanguage(localStorage.getItem("studyflow_lang")||"vi");$("#sidebar").classList.remove("open");window.scrollTo(0,0)}
$$(".nav-item").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
$$("[data-goto]").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.goto)));
$("#menuBtn").onclick=()=>$("#sidebar").classList.toggle("open");
$("#themeBtn").onclick=()=>{document.body.classList.toggle("dark");toast("Đã đổi chế độ hiển thị")};
["heroUpload","quickUpload","emptyUpload"].forEach(id=>$("#"+id).onclick=()=>showPage("library"));
$("#quickPractice").onclick=()=>{refreshPracticeSelect();showPage("practice")};
$("#quickMusic").onclick=()=>$("#musicModal").classList.add("show");
$$("[data-close]").forEach(b=>b.onclick=()=>$("#"+b.dataset.close).classList.remove("show"));
$("#playMusic").onclick=()=>{const u=$("#youtubeUrl").value.trim();const id=ytId(u);if(!id)return toast("Đường dẫn YouTube chưa hợp lệ.");$("#musicFrame").innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0" title="YouTube music" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`;toast("Đã tải trình phát YouTube")};
function ytId(url){try{const u=new URL(url);if(u.hostname.includes("youtu.be"))return u.pathname.slice(1);if(u.hostname.includes("youtube.com"))return u.searchParams.get("v")||u.pathname.split("/").pop()}catch{}return null}
$("#chooseFiles").onclick=()=>$("#sourceFiles").click();
$("#sourceFiles").onchange=e=>handleFiles([...e.target.files]);
$("#answerKeyFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{pendingAnswerKey=await extractFile(f);$("#answerKeyName").textContent=f.name+" · đã đọc";toast("Đã đọc file đáp án. File sẽ được dùng cho tài liệu tiếp theo bạn tải lên.")}catch(err){toast("Không đọc được file đáp án: "+err.message)}};
async function handleFiles(files){for(const file of files){if(file.size>20*1024*1024){toast(file.name+" vượt quá 20MB");continue}try{toast("Đang đọc "+file.name+"...");const text=await extractFile(file);if(!text.trim()){toast("Không trích xuất được văn bản từ "+file.name);continue}const doc={id:Date.now()+Math.random(),name:file.name,type:file.name.split(".").pop().toUpperCase(),size:file.size,text,answerKey:pendingAnswerKey,questions:[],created:new Date().toISOString()};docs.unshift(doc);save();renderDocs();toast("Đã đọc "+file.name+" thành công")}catch(err){console.error(err);toast("Lỗi đọc "+file.name+": "+err.message)}}$("#sourceFiles").value=""}
async function extractFile(file){const ext=file.name.split(".").pop().toLowerCase();if(ext==="txt"||ext==="md")return await file.text();if(ext==="pdf"){if(!window.pdfjsLib)throw Error("Không tải được thư viện PDF");pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";const pdf=await pdfjsLib.getDocument({data:await file.arrayBuffer()}).promise;let out="";for(let i=1;i<=pdf.numPages;i++){const p=await pdf.getPage(i);const c=await p.getTextContent();out+=c.items.map(x=>x.str).join(" ")+"\n"}return out}
if(ext==="docx"){const r=await mammoth.extractRawText({arrayBuffer:await file.arrayBuffer()});return r.value}
if(ext==="pptx"){const zip=await JSZip.loadAsync(await file.arrayBuffer());const names=Object.keys(zip.files).filter(n=>/^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a,b)=>parseInt(a.match(/slide(\d+)/)[1])-parseInt(b.match(/slide(\d+)/)[1]));let out="";for(const n of names){const xml=await zip.files[n].async("text");const doc=new DOMParser().parseFromString(xml,"text/xml");out+=Array.from(doc.getElementsByTagName("a:t")).map(x=>x.textContent).join(" ")+"\n"}return out}
if(["jpg","jpeg","png","webp"].includes(ext)){if(!window.Tesseract)throw Error("Không tải được thư viện OCR");const r=await Tesseract.recognize(file,"vie+eng",{logger:m=>{}});return r.data.text}
throw Error("Định dạng chưa được hỗ trợ")}
function renderDocs(){const n=docs.length;$("#fileCount").textContent=n;$("#statDocs").textContent=n;$("#statQuestions").textContent=docs.reduce((a,d)=>a+(d.questions?.length||0),0);$("#statSessions").textContent=Number(localStorage.getItem("studyflow_sessions")||0);$("#libraryCount").textContent=n+" tài liệu";$("#recentEmpty").style.display=n?"none":"block";$("#recentList").innerHTML=docs.slice(0,4).map(d=>docRow(d,false)).join("");$("#libraryGrid").innerHTML=n?docs.map(d=>docRow(d,true)).join(""):'<div class="empty-inline">Chưa có tài liệu. Hãy tải tệp đầu tiên lên nhé.</div>';refreshPracticeSelect();if(typeof applyLanguage==="function")applyLanguage(localStorage.getItem("studyflow_lang")||"vi")}
function docRow(d,full){return `<div class="${full?"library-item":"recent-item"}"><div class="file-icon">${escapeHtml(d.type.slice(0,4))}</div><div class="${full?"file-meta":""}"><b>${escapeHtml(d.name)}</b><small>${formatSize(d.size)} · ${d.questions?.length||0} câu hỏi</small></div>${full?`<div class="item-actions"><button class="mini-btn" onclick="generateFor('${d.id}')">Tạo câu hỏi</button><button class="mini-btn" onclick="deleteDoc('${d.id}')">×</button></div>`:`<button class="mini-btn" onclick="generateFor('${d.id}')">Tạo câu hỏi →</button>`}</div>`}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function formatSize(n){return n<1024*1024?(n/1024).toFixed(0)+" KB":(n/1024/1024).toFixed(1)+" MB"}
window.deleteDoc=id=>{docs=docs.filter(d=>String(d.id)!==String(id));save();renderDocs();toast("Đã xóa tài liệu")};
function selectedAIProvider(){return $("#aiProviderSelect")?.value || localStorage.getItem("studyflow_ai_provider") || "gemini"}
$("#aiProviderSelect").addEventListener("change", e=>{localStorage.setItem("studyflow_ai_provider",e.target.value);const p=availableAIProviders.find(x=>x.id===e.target.value);toast(p?"Đã chọn "+p.label:"Đã đổi nhà cung cấp AI")});
async function loadAIStatus(){try{const r=await fetch("/api/status");const s=await r.json();availableAIProviders=s.providers||[];const select=$("#aiProviderSelect");const saved=localStorage.getItem("studyflow_ai_provider");const preferred=availableAIProviders.some(x=>x.id===saved)?saved:(availableAIProviders.some(x=>x.id===s.defaultProvider)?s.defaultProvider:availableAIProviders[0]?.id||"");select.innerHTML=availableAIProviders.length?availableAIProviders.map(p=>`<option value="${p.id}">${p.label} · ${p.model}</option>`).join(""):'<option value="">Chưa cấu hình AI</option>';select.disabled=!availableAIProviders.length;if(preferred)select.value=preferred;if(preferred)localStorage.setItem("studyflow_ai_provider",preferred);$("#aiStatus").textContent=availableAIProviders.length?`${availableAIProviders.length} AI sẵn sàng`:"Chưa cấu hình API key";}catch(e){$("#aiStatus").textContent="Chưa kết nối máy chủ";$("#aiProviderSelect").innerHTML='<option value="">Không kết nối máy chủ</option>';$("#aiProviderSelect").disabled=true}}
window.generateFor=async id=>{activeDoc=docs.find(d=>String(d.id)===String(id));if(!activeDoc)return;const count=Number(prompt("Bạn muốn tạo bao nhiêu câu hỏi? (1–40)","10")||10);if(!count)return;const types=["mcq","tf","short","essay"];try{toast("AI đang đọc tài liệu và tạo câu hỏi...");const r=await fetch("/api/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text:activeDoc.text,answerKey:activeDoc.answerKey||"",count,types,level:"Trung bình",provider:selectedAIProvider()})});const data=await r.json();if(!r.ok)throw Error(data.error||"Lỗi tạo câu hỏi");activeDoc.questions=data.questions||[];activeDoc.title=data.title||activeDoc.name;save();renderDocs();toast("Đã tạo "+activeDoc.questions.length+" câu hỏi bằng "+(data.aiProvider||"AI")+"!");refreshPracticeSelect();showPage("practice")}catch(e){toast(e.message)}};
function refreshPracticeSelect(){const s=$("#practiceSet");const old=s.value;s.innerHTML='<option value="">Chọn bộ câu hỏi</option>'+docs.filter(d=>d.questions?.length).map(d=>`<option value="${d.id}">${escapeHtml(d.title||d.name)} (${d.questions.length} câu)</option>`).join("");if([...s.options].some(o=>o.value===old))s.value=old}
$("#startPractice").onclick=()=>{const d=docs.find(x=>String(x.id)===String($("#practiceSet").value));if(!d||!d.questions?.length)return toast("Hãy chọn tài liệu đã tạo câu hỏi.");activeDoc=d;let q=[...d.questions];if($("#shuffleQuestions").checked)q=shuffle(q);const lim=$("#questionLimit").value;if(lim!=="Toàn bộ câu hỏi")q=q.slice(0,Number(lim));if($("#shuffleAnswers").checked)q=q.map(x=>x.type==="mcq"?({...x,options:shuffle(x.options||[])}):x);quiz=q;answers=Array(q.length).fill("");current=0;lastQuiz=q;showPage("quiz");renderQuestion();startTimer()};
function shuffle(a){return [...a].sort(()=>Math.random()-.5)}
function renderQuestion(){const q=quiz[current];if(!q)return;$("#quizProgress").textContent=`Câu ${current+1} / ${quiz.length}`;$("#progressBar").style.width=((current+1)/quiz.length*100)+"%";$("#questionKicker").textContent=`CÂU HỎI ${String(current+1).padStart(2,"0")} · ${typeNames[q.type]||"CÂU HỎI"}`;$("#questionText").textContent=q.question;$("#prevQuestion").disabled=current===0;$("#prevQuestion").style.opacity=current===0?".4":"1";$("#nextQuestion").textContent=current===quiz.length-1?"Nộp bài ✓":"Câu tiếp theo →";const val=answers[current]||"";let html="";if(q.type==="mcq"){html=(q.options||[]).slice(0,4).map((o,i)=>`<label class="answer-option ${val===o?"selected":""}"><span class="option-letter">${"ABCD"[i]}</span><span>${escapeHtml(o)}</span><input type="radio" name="answer" value="${escapeHtml(o)}" ${val===o?"checked":""} hidden></label>`).join("")}else if(q.type==="tf"){html=`<div class="tf-options">${["true","false"].map((v,i)=>`<label class="answer-option ${val===v?"selected":""}"><span class="option-letter">${i?"S":"Đ"}</span>${i?"Sai":"Đúng"}<input type="radio" name="answer" value="${v}" ${val===v?"checked":""} hidden></label>`).join("")}</div>`}else if(q.type==="short"){html=`<input class="answer-input" id="textAnswer" placeholder="Nhập câu trả lời của bạn..." value="${escapeAttr(val)}">`}else{html=`<textarea class="essay-input" id="textAnswer" placeholder="Viết câu trả lời của bạn tại đây...">${escapeHtml(val)}</textarea>`}$("#answerArea").innerHTML=html;$$(".answer-option").forEach(el=>el.onclick=()=>{const input=el.querySelector("input");answers[current]=input.value;renderQuestion()});const ta=$("#textAnswer");if(ta)ta.oninput=()=>answers[current]=ta.value;if(typeof applyLanguage==="function")applyLanguage(localStorage.getItem("studyflow_lang")||"vi")}
function escapeAttr(s){return escapeHtml(s).replace(/`/g,"&#96;")}
function startTimer(){clearInterval(timerId);secondsLeft=Number($("#timeLimit").value);updateTimer();if(!secondsLeft){$("#timer").textContent="◷ Không giới hạn";return}timerId=setInterval(()=>{secondsLeft--;updateTimer();if(secondsLeft<=0){clearInterval(timerId);toast("Hết giờ! Bài làm sẽ được nộp.");submitQuiz()}},1000)}
function updateTimer(){if(!Number($("#timeLimit").value))return;$("#timer").textContent=`◷ ${String(Math.floor(secondsLeft/60)).padStart(2,"0")}:${String(secondsLeft%60).padStart(2,"0")}`;$("#timer").style.background=secondsLeft<=10?"#ffe5e2":"#fff0e9"}
$("#prevQuestion").onclick=()=>{if(current>0){current--;renderQuestion()}};
$("#nextQuestion").onclick=()=>{if(current<quiz.length-1){current++;renderQuestion()}else submitQuiz()};
$("#quitQuiz").onclick=()=>{if(confirm("Thoát lượt luyện tập? Bài làm hiện tại sẽ không được chấm.")){clearInterval(timerId);showPage("practice")}};
async function submitQuiz(){clearInterval(timerId);localStorage.setItem("studyflow_sessions",String(Number(localStorage.getItem("studyflow_sessions")||0)+1));$("#statSessions").textContent=localStorage.getItem("studyflow_sessions");$("#scoreNumber").innerHTML="…<small> / "+quiz.reduce((a,q)=>a+(q.points||1),0)+"</small>";$("#scoreCaption").textContent="AI đang chấm bài...";$("#resultSummary").textContent="Đang đối chiếu câu trả lời của bạn.";$("#gradingDetails").innerHTML="";showPage("result");try{const r=await fetch("/api/grade",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({questions:quiz,answers,answerKey:activeDoc?.answerKey||"",provider:selectedAIProvider()})});const data=await r.json();if(!r.ok)throw Error(data.error||"Lỗi chấm bài");const max=data.maxScore||quiz.reduce((a,q)=>a+(q.points||1),0);$("#scoreNumber").innerHTML=`${data.score??"—"}<small> / ${max}</small>`;$("#scoreCaption").textContent=`${max?Math.round((data.score/max)*100):0}% hoàn thành`;$("#resultSummary").textContent=data.summary||"Bạn đã hoàn thành bài luyện tập.";$("#gradingDetails").innerHTML=(data.results||[]).map((x,i)=>`<div class="grade-item"><b><span class="${x.correct?"grade-good":"grade-bad"}">${x.correct?"✓ Chính xác":"✕ Chưa chính xác"}</span> · Câu ${i+1}</b><p>${escapeHtml(x.feedback||"")}</p>${x.correctAnswer?`<p><b>Đáp án tham khảo:</b> ${escapeHtml(x.correctAnswer)}</p>`:""}</div>`).join("");}catch(e){$("#scoreNumber").innerHTML="—<small> / —</small>";$("#scoreCaption").textContent="Chưa thể chấm điểm";$("#resultSummary").textContent=e.message;$("#gradingDetails").innerHTML='<div class="grade-item"><p>Kiểm tra kết nối máy chủ và cấu hình API AI, sau đó thử lại.</p></div>'}}
$("#retryQuiz").onclick=()=>{if(!activeDoc)return;$("#practiceSet").value=activeDoc.id;$("#startPractice").click()};
$("#backDashboard").onclick=()=>showPage("dashboard");
loadAIStatus();
load();


// Multilingual interface: Vietnamese, English, Simplified/Traditional Chinese, Korean, Japanese and German.
const translations = {
"Không gian học tập": {en:"Study space", "zh-CN":"学习空间", "zh-TW":"學習空間", ko:"학습 공간", ja:"学習スペース", de:"Lernbereich"},
"Tổng quan": {en:"Overview", "zh-CN":"总览", "zh-TW":"總覽", ko:"개요", ja:"概要", de:"Übersicht"},
"Tài liệu của tôi": {en:"My documents", "zh-CN":"我的资料", "zh-TW":"我的文件", ko:"내 학습 자료", ja:"マイ資料", de:"Meine Dokumente"},
"Luyện tập": {en:"Practice", "zh-CN":"练习", "zh-TW":"練習", ko:"학습 연습", ja:"練習", de:"Üben"},
"KHÔNG GIAN HỌC": {en:"STUDY SPACE", "zh-CN":"学习空间", "zh-TW":"學習空間", ko:"학습 공간", ja:"学習スペース", de:"LERNBEREICH"},
"Góc học tập": {en:"Study corner", "zh-CN":"学习角", "zh-TW":"學習角落", ko:"학습 공간", ja:"学習コーナー", de:"Lernecke"},
"Học mỗi ngày một chút": {en:"Learn a little every day", "zh-CN":"每天进步一点", "zh-TW":"每天進步一點", ko:"매일 조금씩 배우기", ja:"毎日少しずつ学ぼう", de:"Jeden Tag ein bisschen lernen"},
"Học tập tập trung": {en:"Focused learning", "zh-CN":"专注学习", "zh-TW":"專注學習", ko:"집중 학습", ja:"集中学習", de:"Konzentriertes Lernen"},
"Biến tài liệu thành kiến thức của bạn.": {en:"Turn your documents into knowledge.", "zh-CN":"将资料转化为你的知识。", "zh-TW":"將文件轉化為你的知識。", ko:"자료를 나만의 지식으로 바꿔 보세요.", ja:"資料を自分の知識に変えましょう。", de:"Verwandle deine Unterlagen in Wissen."},
"Học thông minh hơn.": {en:"Study smarter.", "zh-CN":"更聪明地学习。", "zh-TW":"更聰明地學習。", ko:"더 똑똑하게 공부하세요.", ja:"もっと賢く学ぼう。", de:"Lerne cleverer."},
"Tiến xa hơn.": {en:"Go further.", "zh-CN":"更进一步。", "zh-TW":"更進一步。", ko:"더 멀리 나아가세요.", ja:"さらに前進しよう。", de:"Komm weiter."},
"Tải tài liệu của bạn lên, để StudyFlow biến kiến thức thành những bài luyện tập cá nhân hóa.": {en:"Upload your materials and let StudyFlow turn knowledge into personalized practice.", "zh-CN":"上传学习资料，让 StudyFlow 将知识转化为个性化练习。", "zh-TW":"上傳學習文件，讓 StudyFlow 將知識轉化為個人化練習。", ko:"학습 자료를 업로드하면 StudyFlow가 맞춤형 문제로 만들어 드립니다.", ja:"資料をアップロードすると、StudyFlowが自分に合った練習問題を作成します。", de:"Lade deine Lernmaterialien hoch und StudyFlow erstellt daraus individuelle Übungen."},
"Tạo bài luyện tập": {en:"Create a practice set", "zh-CN":"创建练习", "zh-TW":"建立練習", ko:"연습 문제 만들기", ja:"練習問題を作成", de:"Übung erstellen"},
"BẮT ĐẦU NGAY": {en:"GET STARTED", "zh-CN":"立即开始", "zh-TW":"立即開始", ko:"지금 시작", ja:"さっそく始めよう", de:"JETZT STARTEN"},
"Không gian của bạn": {en:"Your workspace", "zh-CN":"你的学习空间", "zh-TW":"你的學習空間", ko:"나의 학습 공간", ja:"あなたの学習スペース", de:"Dein Lernbereich"},
"Mọi thứ bạn cần để học tốt hơn": {en:"Everything you need to learn better", "zh-CN":"助你高效学习所需的一切", "zh-TW":"助你有效學習所需的一切", ko:"더 나은 학습을 위한 모든 것", ja:"より良く学ぶために必要なすべて", de:"Alles für besseres Lernen"},
"Tải tài liệu lên": {en:"Upload documents", "zh-CN":"上传资料", "zh-TW":"上傳文件", ko:"자료 업로드", ja:"資料をアップロード", de:"Dokumente hochladen"},
"PDF, Word, PowerPoint, hình ảnh...": {en:"PDF, Word, PowerPoint, images...", "zh-CN":"PDF、Word、PowerPoint、图片……", "zh-TW":"PDF、Word、PowerPoint、圖片……", ko:"PDF, Word, PowerPoint, 이미지...", ja:"PDF、Word、PowerPoint、画像...", de:"PDF, Word, PowerPoint, Bilder ..."},
"Luyện tập ngay": {en:"Practice now", "zh-CN":"立即练习", "zh-TW":"立即練習", ko:"지금 연습하기", ja:"今すぐ練習", de:"Jetzt üben"},
"Ôn tập từ những câu hỏi đã tạo.": {en:"Review your generated questions.", "zh-CN":"复习已生成的问题。", "zh-TW":"複習已產生的題目。", ko:"생성된 문제를 복습하세요.", ja:"作成した問題を復習しましょう。", de:"Wiederhole deine erstellten Fragen."},
"Góc âm nhạc": {en:"Music corner", "zh-CN":"音乐角", "zh-TW":"音樂角落", ko:"음악 공간", ja:"ミュージックコーナー", de:"Musikecke"},
"Thêm video YouTube để nghe khi học.": {en:"Add a YouTube video to listen while studying.", "zh-CN":"添加 YouTube 视频，学习时收听。", "zh-TW":"新增 YouTube 影片，學習時收聽。", ko:"공부하면서 들을 YouTube 동영상을 추가하세요.", ja:"勉強中に聴くYouTube動画を追加しましょう。", de:"Füge ein YouTube-Video hinzu, das du beim Lernen hören kannst."},
"Tài liệu gần đây": {en:"Recent documents", "zh-CN":"最近的资料", "zh-TW":"最近的文件", ko:"최근 자료", ja:"最近の資料", de:"Zuletzt verwendete Dokumente"},
"Xem tất cả →": {en:"View all →", "zh-CN":"查看全部 →", "zh-TW":"查看全部 →", ko:"모두 보기 →", ja:"すべて表示 →", de:"Alle anzeigen →"},
"Chưa có tài liệu nào": {en:"No documents yet", "zh-CN":"暂无资料", "zh-TW":"尚無文件", ko:"아직 자료가 없습니다", ja:"まだ資料がありません", de:"Noch keine Dokumente"},
"Tải tài liệu đầu tiên để bắt đầu hành trình học tập.": {en:"Upload your first document to begin your learning journey.", "zh-CN":"上传第一份资料，开启学习之旅。", "zh-TW":"上傳第一份文件，開啟學習之旅。", ko:"첫 자료를 업로드하고 학습을 시작하세요.", ja:"最初の資料をアップロードして学習を始めましょう。", de:"Lade dein erstes Dokument hoch und starte deine Lernreise."},
"＋ Tải tài liệu": {en:"＋ Upload document", "zh-CN":"＋ 上传资料", "zh-TW":"＋ 上傳文件", ko:"＋ 자료 업로드", ja:"＋ 資料をアップロード", de:"＋ Dokument hochladen"},
"THƯ VIỆN CÁ NHÂN": {en:"PERSONAL LIBRARY", "zh-CN":"个人资料库", "zh-TW":"個人資料庫", ko:"개인 자료실", ja:"マイライブラリ", de:"PERSÖNLICHE BIBLIOTHEK"},
"Tài liệu": {en:"Documents", "zh-CN":"资料", "zh-TW":"文件", ko:"자료", ja:"資料", de:"Dokumente"},
"Tạo câu hỏi": {en:"Generate questions", "zh-CN":"生成题目", "zh-TW":"產生題目", ko:"문제 생성", ja:"問題を作成", de:"Fragen erstellen"},
"của tôi.": {en:"library.", "zh-CN":"", "zh-TW":"", ko:"", ja:"", de:""},
"Lưu trữ tài liệu, đáp án và bộ câu hỏi để luyện tập bất cứ lúc nào.": {en:"Store documents, answer keys and question sets to practice anytime.", "zh-CN":"保存资料、答案和题库，随时练习。", "zh-TW":"儲存文件、答案與題庫，隨時練習。", ko:"자료, 정답 및 문제 세트를 저장해 언제든지 연습하세요.", ja:"資料、解答、問題セットを保存していつでも練習できます。", de:"Speichere Dokumente, Lösungsschlüssel und Fragensätze zum Üben."},
"Thêm tài liệu học tập": {en:"Add study materials", "zh-CN":"添加学习资料", "zh-TW":"新增學習文件", ko:"학습 자료 추가", ja:"学習資料を追加", de:"Lernmaterial hinzufügen"},
"Kéo thả tệp vào đây hoặc chọn từ thiết bị của bạn.": {en:"Drag files here or choose them from your device.", "zh-CN":"将文件拖到这里，或从设备中选择。", "zh-TW":"將檔案拖曳至此，或從裝置中選取。", ko:"파일을 여기로 끌어오거나 기기에서 선택하세요.", ja:"ファイルをここにドラッグするか、端末から選択してください。", de:"Ziehe Dateien hierher oder wähle sie von deinem Gerät aus."},
"Chọn tài liệu": {en:"Choose files", "zh-CN":"选择文件", "zh-TW":"選擇檔案", ko:"파일 선택", ja:"ファイルを選択", de:"Dateien auswählen"},
"ĐÃ LƯU": {en:"SAVED", "zh-CN":"已保存", "zh-TW":"已儲存", ko:"저장됨", ja:"保存済み", de:"GESPEICHERT"},
"Tài liệu của bạn": {en:"Your documents", "zh-CN":"你的资料", "zh-TW":"你的文件", ko:"내 자료", ja:"あなたの資料", de:"Deine Dokumente"},
"ÔN TẬP & CỦNG CỐ": {en:"REVIEW & PRACTICE", "zh-CN":"复习与巩固", "zh-TW":"複習與鞏固", ko:"복습 및 강화", ja:"復習と定着", de:"WIEDERHOLEN & FESTIGEN"},
"Chế độ": {en:"Practice", "zh-CN":"练习模式", "zh-TW":"練習模式", ko:"연습 모드", ja:"練習モード", de:"Übungsmodus"},
"luyện tập.": {en:"mode.", "zh-CN":"", "zh-TW":"", ko:"", ja:"", de:""},
"Chọn bộ câu hỏi, tùy chỉnh thời gian và bắt đầu thử thách bản thân.": {en:"Choose a question set, customize the time and challenge yourself.", "zh-CN":"选择题库、设置时间，开始挑战自己。", "zh-TW":"選擇題庫、設定時間，開始挑戰自己。", ko:"문제 세트를 선택하고 시간을 설정해 도전해 보세요.", ja:"問題セットと時間を選んで、自分に挑戦しましょう。", de:"Wähle einen Fragensatz, lege die Zeit fest und fordere dich heraus."},
"Thiết lập lượt luyện tập": {en:"Set up a practice session", "zh-CN":"设置练习", "zh-TW":"設定練習", ko:"연습 설정", ja:"練習の設定", de:"Übungseinheit einrichten"},
"Chọn tài liệu / bộ câu hỏi": {en:"Choose a document / question set", "zh-CN":"选择资料／题库", "zh-TW":"選擇文件／題庫", ko:"자료 / 문제 세트 선택", ja:"資料／問題セットを選択", de:"Dokument / Fragensatz auswählen"},
"Số câu hỏi": {en:"Number of questions", "zh-CN":"题目数量", "zh-TW":"題目數量", ko:"문항 수", ja:"問題数", de:"Anzahl der Fragen"},
"Toàn bộ câu hỏi": {en:"All questions", "zh-CN":"全部题目", "zh-TW":"全部題目", ko:"전체 문항", ja:"すべての問題", de:"Alle Fragen"},
"Thời gian mỗi câu": {en:"Time per question", "zh-CN":"每题时间", "zh-TW":"每題時間", ko:"문항당 시간", ja:"1問あたりの時間", de:"Zeit pro Frage"},
"Không giới hạn": {en:"No limit", "zh-CN":"不限时", "zh-TW":"不限時", ko:"시간 제한 없음", ja:"時間制限なし", de:"Keine Begrenzung"},
"Đảo thứ tự câu hỏi": {en:"Shuffle questions", "zh-CN":"打乱题目顺序", "zh-TW":"打亂題目順序", ko:"문제 순서 섞기", ja:"問題の順番をシャッフル", de:"Fragen mischen"},
"Thứ tự câu hỏi thay đổi mỗi lượt": {en:"Question order changes each session", "zh-CN":"每次练习都会更改题目顺序", "zh-TW":"每次練習都會更改題目順序", ko:"연습할 때마다 문제 순서가 바뀝니다", ja:"練習ごとに問題の順番が変わります", de:"Die Reihenfolge ändert sich bei jeder Übung."},
"Đảo thứ tự đáp án": {en:"Shuffle answers", "zh-CN":"打乱答案顺序", "zh-TW":"打亂答案順序", ko:"답안 순서 섞기", ja:"選択肢をシャッフル", de:"Antworten mischen"},
"Xáo trộn các lựa chọn trắc nghiệm": {en:"Shuffle multiple-choice options", "zh-CN":"打乱选择题选项", "zh-TW":"打亂選擇題選項", ko:"객관식 선택지 순서를 섞습니다", ja:"選択問題の選択肢を並べ替えます", de:"Mischt die Antwortoptionen."},
"Bắt đầu luyện tập": {en:"Start practicing", "zh-CN":"开始练习", "zh-TW":"開始練習", ko:"연습 시작", ja:"練習を開始", de:"Übung starten"},
"Mẹo học hiệu quả": {en:"Study tips", "zh-CN":"高效学习技巧", "zh-TW":"有效學習技巧", ko:"효과적인 학습 팁", ja:"効果的な学習のコツ", de:"Lerntipps"},
"Chia nhỏ thời gian học, tự kiểm tra kiến thức và xem lại những câu trả lời chưa chính xác.": {en:"Break study time into chunks, test yourself and review incorrect answers.", "zh-CN":"将学习时间分成小段，自测知识并复习答错的题目。", "zh-TW":"將學習時間分成小段，自我測驗並複習答錯的題目。", ko:"학습 시간을 나누고 스스로 테스트한 뒤 틀린 답을 복습하세요.", ja:"学習時間を区切り、自分で確認し、間違えた答えを見直しましょう。", de:"Teile deine Lernzeit auf, teste dich selbst und wiederhole falsche Antworten."},
"HOÀN THÀNH LƯỢT LUYỆN TẬP": {en:"PRACTICE COMPLETED", "zh-CN":"练习完成", "zh-TW":"練習完成", ko:"연습 완료", ja:"練習完了", de:"ÜBUNG ABGESCHLOSSEN"},
"Bạn đã làm ": {en:"You did ", "zh-CN":"你完成得", "zh-TW":"你完成得", ko:"정말", ja:"とても", de:"Du hast es "},
"rất tốt!": {en:"great!", "zh-CN":"很好！", "zh-TW":"很好！", ko:"잘했어요!", ja:"よくできました！", de:"gut gemacht!"},
"Cùng xem lại kết quả của bạn nhé.": {en:"Let's review your results.", "zh-CN":"一起来看看你的成绩吧。", "zh-TW":"一起來看看你的成績吧。", ko:"결과를 함께 확인해 보세요.", ja:"結果を一緒に確認しましょう。", de:"Schauen wir uns deine Ergebnisse an."},
"Điểm số": {en:"Score", "zh-CN":"分数", "zh-TW":"分數", ko:"점수", ja:"得点", de:"Punktzahl"},
"Đang chờ chấm điểm": {en:"Waiting for grading", "zh-CN":"等待评分", "zh-TW":"等待評分", ko:"채점 대기 중", ja:"採点待ち", de:"Warten auf Bewertung"},
"Luyện tập lại ↻": {en:"Practice again ↻", "zh-CN":"再次练习 ↻", "zh-TW":"再次練習 ↻", ko:"다시 연습 ↻", ja:"もう一度練習 ↻", de:"Erneut üben ↻"},
"Về trang chủ": {en:"Back to home", "zh-CN":"返回主页", "zh-TW":"返回首頁", ko:"홈으로", ja:"ホームに戻る", de:"Zur Startseite"},
"← Thoát bài luyện tập": {en:"← Exit practice", "zh-CN":"← 退出练习", "zh-TW":"← 離開練習", ko:"← 연습 종료", ja:"← 練習を終了", de:"← Übung verlassen"},
"← Quay lại": {en:"← Previous", "zh-CN":"← 上一题", "zh-TW":"← 上一題", ko:"← 이전", ja:"← 前へ", de:"← Zurück"},
"Câu tiếp theo →": {en:"Next question →", "zh-CN":"下一题 →", "zh-TW":"下一題 →", ko:"다음 문제 →", ja:"次の問題 →", de:"Nächste Frage →"},
"Nộp bài ✓": {en:"Submit ✓", "zh-CN":"提交 ✓", "zh-TW":"繳交 ✓", ko:"제출 ✓", ja:"提出 ✓", de:"Abgeben ✓"},
"CÂU HỎI": {en:"QUESTION", "zh-CN":"题目", "zh-TW":"題目", ko:"문항", ja:"問題", de:"FRAGE"},
"TRẮC NGHIỆM": {en:"MULTIPLE CHOICE", "zh-CN":"选择题", "zh-TW":"選擇題", ko:"객관식", ja:"選択問題", de:"MULTIPLE CHOICE"},
"ĐÚNG / SAI": {en:"TRUE / FALSE", "zh-CN":"判断题", "zh-TW":"是非題", ko:"참 / 거짓", ja:"正誤問題", de:"RICHTIG / FALSCH"},
"TRẢ LỜI NGẮN": {en:"SHORT ANSWER", "zh-CN":"简答题", "zh-TW":"簡答題", ko:"단답형", ja:"短答式", de:"KURZANTWORT"},
"TỰ LUẬN": {en:"ESSAY", "zh-CN":"论述题", "zh-TW":"申論題", ko:"서술형", ja:"記述式", de:"AUFSATZ"},
"Nhập câu trả lời của bạn...": {en:"Enter your answer...", "zh-CN":"输入你的答案……", "zh-TW":"輸入你的答案……", ko:"답변을 입력하세요...", ja:"回答を入力してください...", de:"Gib deine Antwort ein ..."},
"Viết câu trả lời của bạn tại đây...": {en:"Write your answer here...", "zh-CN":"在此输入你的答案……", "zh-TW":"在此輸入你的答案……", ko:"여기에 답변을 작성하세요...", ja:"ここに回答を入力してください...", de:"Schreibe deine Antwort hier ..."},
"Đúng": {en:"True", "zh-CN":"正确", "zh-TW":"正確", ko:"참", ja:"正しい", de:"Richtig"},
"Sai": {en:"False", "zh-CN":"错误", "zh-TW":"錯誤", ko:"거짓", ja:"誤り", de:"Falsch"},
"Đang kiểm tra AI...": {en:"Checking AI...", "zh-CN":"正在检查 AI...", "zh-TW":"正在檢查 AI...", ko:"AI 확인 중...", ja:"AIを確認中...", de:"KI wird überprüft ..."},
"AI đã sẵn sàng": {en:"AI ready", "zh-CN":"AI 已就绪", "zh-TW":"AI 已就緒", ko:"AI 준비 완료", ja:"AIの準備ができました", de:"KI ist bereit"},
"Cần cấu hình AI": {en:"AI setup required", "zh-CN":"需要配置 AI", "zh-TW":"需要設定 AI", ko:"AI 설정 필요", ja:"AIの設定が必要です", de:"KI-Konfiguration erforderlich"},
"Chưa kết nối máy chủ": {en:"Server not connected", "zh-CN":"服务器未连接", "zh-TW":"伺服器未連線", ko:"서버가 연결되지 않았습니다", ja:"サーバーに接続されていません", de:"Server nicht verbunden"},
"Phát nhạc ▶": {en:"Play music ▶", "zh-CN":"播放音乐 ▶", "zh-TW":"播放音樂 ▶", ko:"음악 재생 ▶", ja:"音楽を再生 ▶", de:"Musik abspielen ▶"},
"Dán đường dẫn video hoặc playlist YouTube để phát nhạc khi học.": {en:"Paste a YouTube video or playlist link to play music while studying.", "zh-CN":"粘贴 YouTube 视频或播放列表链接，在学习时播放音乐。", "zh-TW":"貼上 YouTube 影片或播放清單連結，學習時播放音樂。", ko:"공부하면서 음악을 들을 수 있도록 YouTube 동영상 또는 재생목록 링크를 붙여넣으세요.", ja:"学習中に音楽を再生するには、YouTube動画または再生リストのリンクを貼り付けてください。", de:"Füge einen YouTube-Video- oder Playlist-Link ein, um beim Lernen Musik zu hören."},
"Đóng": {en:"Close", "zh-CN":"关闭", "zh-TW":"關閉", ko:"닫기", ja:"閉じる", de:"Schließen"},
"Video sẽ hiển thị tại đây": {en:"Your video will appear here", "zh-CN":"视频将在此显示", "zh-TW":"影片將顯示於此", ko:"동영상이 여기에 표시됩니다", ja:"動画はここに表示されます", de:"Dein Video wird hier angezeigt"},
"tài liệu": {en:"documents", "zh-CN":"份资料", "zh-TW":"份文件", ko:"개 자료", ja:"件の資料", de:"Dokumente"},
"Câu hỏi đã tạo": {en:"Questions generated", "zh-CN":"已生成题目", "zh-TW":"已產生題目", ko:"생성된 문제", ja:"作成した問題", de:"Erstellte Fragen"},
"Lượt luyện tập": {en:"Practice sessions", "zh-CN":"练习次数", "zh-TW":"練習次數", ko:"연습 횟수", ja:"練習回数", de:"Übungseinheiten"}
};
const languageNames = {vi:"Tiếng Việt", en:"English", "zh-CN":"简体中文", "zh-TW":"繁體中文（台灣）", ko:"한국어", ja:"日本語", de:"Deutsch"};
function applyLanguage(lang){
  const locale = translations;
  const allLangs = ["en","zh-CN","zh-TW","ko","ja","de"];
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
  nodes.forEach(node=>{
    const raw=node.nodeValue, key=raw.trim(); if(!key)return;
    let viKey=Object.keys(locale).find(k=>k===key || allLangs.some(l=>locale[k][l]===key));
    if(!viKey)return;
    const translated=lang==="vi"?viKey:(locale[viKey][lang]??locale[viKey].en??viKey);
    node.nodeValue=raw.replace(key,translated);
  });
  const placeholders={
    "Nhập câu trả lời của bạn...":{en:"Enter your answer...", "zh-CN":"输入你的答案……","zh-TW":"輸入你的答案……",ko:"답변을 입력하세요...",ja:"回答を入力してください...",de:"Gib deine Antwort ein ..."},
    "Viết câu trả lời của bạn tại đây...":{en:"Write your answer here...", "zh-CN":"在此输入你的答案……","zh-TW":"在此輸入你的答案……",ko:"여기에 답변을 작성하세요...",ja:"ここに回答を入力してください...",de:"Schreibe deine Antwort hier ..."}
  };
  $$("[placeholder]").forEach(el=>{
    const original=el.dataset.viPlaceholder||el.placeholder;
    if(!el.dataset.viPlaceholder)el.dataset.viPlaceholder=original;
    const p=placeholders[original]; el.placeholder=lang==="vi"?original:(p?.[lang]||p?.en||original);
  });
  document.documentElement.lang=lang;
  document.title=lang==="vi"?"StudyFlow — Không gian học tập thông minh":"StudyFlow — "+({en:"Smart Learning Space","zh-CN":"智能学习空间","zh-TW":"智慧學習空間",ko:"스마트 학습 공간",ja:"スマート学習スペース",de:"Intelligenter Lernbereich"}[lang]||"Smart Learning Space");
  localStorage.setItem("studyflow_lang",lang);
}
$("#languageSelect").value=localStorage.getItem("studyflow_lang")||"vi";
$("#languageSelect").addEventListener("change",e=>{applyLanguage(e.target.value);toast(({vi:"Đã chuyển sang tiếng Việt",en:"Language changed to English","zh-CN":"已切换为简体中文","zh-TW":"已切換為繁體中文（台灣）",ko:"한국어로 변경되었습니다",ja:"日本語に切り替えました",de:"Sprache auf Deutsch geändert"})[e.target.value])});
applyLanguage($("#languageSelect").value);
