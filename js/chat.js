
import { initializeApp } from
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getFirestore,
  collection,
  addDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  onSnapshot,
  query,
  orderBy,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// config.jsで設定したFirebase情報を取得
const firebaseConfig = window.firebaseConfig;

if (!firebaseConfig) {
  throw new Error("Firebaseの設定が読み込めていません。config.jsを確認してください。");
}

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const COLLECTION_NAME = "xmas_tree";


let currentMode = "draw"; // "draw" または "sticker"
let selectedSticker = "🌟";
let hasDrawn = false;

// --- 1. モード切り替え（手書き / シール） ---
$("#tabDraw").on("click", function () {
  currentMode = "draw";
  $("#tabDraw").addClass("active");
  $("#tabSticker").removeClass("active");
  $("#drawPanel").css("display", "flex");
  $("#stickerPanel").hide();
  $("#tapGuide").text("絵を描いたら、ツリーの好きな場所をタップして飾ろう");
});

$("#tabSticker").on("click", function () {
  currentMode = "sticker";
  $("#tabSticker").addClass("active");
  $("#tabDraw").removeClass("active");
  $("#drawPanel").hide();
  $("#stickerPanel").css("display", "grid");
  $("#tapGuide").text(`シール（${selectedSticker}）を貼りたい場所をタップしよう`);
});

// --- 2. シール選択 ---
$(".sticker-btn").on("click", function () {
  $(".sticker-btn").removeClass("selected");
  $(this).addClass("selected");
  selectedSticker = $(this).data("sticker");
  $("#tapGuide").text(`シール（${selectedSticker}）を貼りたい場所をタップしよう`);
});

// --- 3. お絵かきキャンバス処理 ---
const canvas = document.getElementById("drawCanvas");
const ctx = canvas.getContext("2d");
ctx.lineWidth = 5;
ctx.lineCap = "round";
ctx.lineJoin = "round";
ctx.strokeStyle = "#ff3b30";

let isDrawing = false;

function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  const touch = e.originalEvent.touches ? e.originalEvent.touches[0] : null;
  const clientX = touch ? touch.clientX : e.clientX;
  const clientY = touch ? touch.clientY : e.clientY;
  return { x: clientX - rect.left, y: clientY - rect.top };
}

$("#drawCanvas").on("mousedown touchstart", function (e) {
  isDrawing = true;
  hasDrawn = true;
  const pos = getPos(e);
  ctx.beginPath();
  ctx.moveTo(pos.x, pos.y);
});

$("#drawCanvas").on("mousemove touchmove", function (e) {
  if (!isDrawing) return;
  e.preventDefault();
  const pos = getPos(e);
  ctx.lineTo(pos.x, pos.y);
  ctx.stroke();
});

$("#drawCanvas").on("mouseup mouseleave touchend", function () {
  isDrawing = false;
});

$(".color-btn").on("click", function () {
  $(".color-btn").removeClass("active");
  $(this).addClass("active");
  ctx.strokeStyle = $(this).data("color");
});

function clearCanvas() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  hasDrawn = false;
}

$("#clearCanvas").on("click", function () {
  clearCanvas();
});

// --- 4. ツリーをタップして飾り＋コメントを保存 ---
$("#treeStage").on("click", async function (e) {
  if (currentMode === "draw" && !hasDrawn) {
    alert("先に下の四角い枠の中に、指やマウスでオーナメントを描いてください。");
    return;
  }

  const rect = this.getBoundingClientRect();
  const xPercent = (((e.clientX - rect.left) / rect.width) * 100).toFixed(1);
  const yPercent = (((e.clientY - rect.top) / rect.height) * 100).toFixed(1);

  const userName = $("#name").val().trim() || "匿名";
  const comment = $("#text").val().trim();
  const actionText =
    currentMode === "draw"
      ? "手書きオーナメントを飾りました"
      : `${selectedSticker} のシールを貼りました`;

  const postData = {
    name: userName,
    type: currentMode,
    actionText: actionText,
    text: comment,
    x: Number(xPercent),
    y: Number(yPercent),
    time: serverTimestamp(),
  };

  if (currentMode === "draw") {
    postData.imageData = canvas.toDataURL("image/png");
  } else {
    postData.sticker = selectedSticker;
  }

  await addDoc(collection(db, COLLECTION_NAME), postData);

  if (currentMode === "draw") clearCanvas();
  $("#text").val("");
});

// --- 5. コメントだけチャット送信 ---
async function sendMessage() {
  const comment = $("#text").val().trim();
  if (!comment) {
    alert("コメントを入力してください。");
    return;
  }

  const postData = {
    name: $("#name").val().trim() || "匿名",
    type: "chat",
    actionText: "",
    text: comment,
    time: serverTimestamp(),
  };

  await addDoc(collection(db, COLLECTION_NAME), postData);
  $("#text").val("");
}

$("#send").on("click", function () {
  sendMessage();
});

$("#text").on("keydown", function (e) {
  if (e.keyCode === 13) {
    sendMessage();
  }
});

// --- 6. 削除ボタンが押されたとき ---
$(document).on("click", ".btn-delete", async function () {
  const docId = $(this).data("id");
  if (!confirm("この飾り（またはコメント）を削除しますか？")) return;
  await deleteDoc(doc(db, COLLECTION_NAME, docId));
});

// --- 7. XSS対策用エスケープ ---
function escapeHTML(str) {
  return String(str || "").replace(/[&<>"']/g, function (m) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m];
  });
}

// --- 8. Firestoreのデータを配列に変換 ---
function treeDocuments(docs) {
  const items = [];
  for (let i = 0; i < docs.length; i++) {
    const data = docs[i].data();
    items.push({
      id: docs[i].id,
      name: data.name || "匿名",
      type: data.type || "chat",
      actionText: data.actionText || "",
      text: data.text || "",
      imageData: data.imageData || "",
      sticker: data.sticker || "",
      x: data.x,
      y: data.y,
      time: data.time,
    });
  }
  return items;
}

// --- 9. ツリー上にオーナメントを描画 ---
function renderTree(items) {
  $("#treeStage .ornament-item").remove();

  // 古い順（貼った順）に並べて重ねる
  const sortedForTree = [...items].reverse();

  for (let i = 0; i < sortedForTree.length; i++) {
    const item = sortedForTree[i];
    if (item.type === "chat") continue;

    let $el;
    if (item.type === "draw") {
      $el = $("<img>")
        .addClass("ornament-item ornament-img")
        .attr("src", item.imageData);
    } else {
      $el = $("<div>")
        .addClass("ornament-item ornament-sticker")
        .text(item.sticker);
    }

    $el.css({
      left: `${item.x}%`,
      top: `${item.y}%`,
    });

    // オーナメントをタップした時のメッセージ表示
    $el.on("click", function (e) {
      e.stopPropagation();
      const timeStr = typeof formatTime === "function" ? formatTime(item.time) : "";
      const commentLine = item.text ? `\nコメント：「${item.text}」` : "";
      alert(`${item.name}（${timeStr}）\n${item.actionText}${commentLine}`);
    });

    $("#treeStage").append($el);
  }
}

// --- 10. 履歴の <li> タグ配列を生成 ---
function historyElements(items) {
  const elements = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const isChat = item.type === "chat";
    const timeStr = typeof formatTime === "function" ? formatTime(item.time) : "";

    let thumbHTML = "";
    if (isChat) {
      thumbHTML = `<div class="log-thumb">💬</div>`;
    } else if (item.type === "draw") {
      thumbHTML = `<img class="log-thumb" src="${item.imageData}" />`;
    } else {
      thumbHTML = `<div class="log-thumb">${item.sticker}</div>`;
    }

    const actionHTML =
      !isChat && item.actionText
        ? `<div class="log-action">${escapeHTML(item.actionText)}</div>`
        : "";
    const commentHTML = item.text
      ? `<div class="log-comment">${escapeHTML(item.text)}</div>`
      : "";

    elements.push(`
      <li class="${isChat ? "chat-only" : ""}">
        ${thumbHTML}
        <div class="log-content">
          <div class="log-meta">
            <span class="log-user">${escapeHTML(item.name)}</span>
            <div class="log-right">
              <span class="log-date">${timeStr}</span>
              <button type="button" class="btn-delete" data-id="${item.id}">削除</button>
            </div>
          </div>
          ${actionHTML}
          ${commentHTML}
        </div>
      </li>
    `);
  }
  return elements;
}

// --- 11. リアルタイム監視 ---
const q = query(collection(db, COLLECTION_NAME), orderBy("time", "desc"));

onSnapshot(q, function (querySnapshot) {
  const items = treeDocuments(querySnapshot.docs);
  $("#historyCount").text(`${items.length}件`);

  renderTree(items);
  $("#output").html(historyElements(items));
});
