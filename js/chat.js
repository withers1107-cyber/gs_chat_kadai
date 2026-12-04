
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

// =================================
// 1. Firebase初期化
// =================================

if (!window.firebaseConfig) {
  alert("Firebaseの設定が読み込めません。config.jsを確認してください。");
  throw new Error("firebaseConfig is undefined");
}

const app = initializeApp(window.firebaseConfig);
const db = getFirestore(app);

const COLLECTION_NAME = "xmas_tree";

// =================================
// 2. 基本設定
// =================================

let currentMode = "draw";
let selectedSticker = "🌟";
let hasDrawn = false;

const canvas = document.getElementById("drawCanvas");
const ctx = canvas.getContext("2d");

ctx.lineWidth = 5;
ctx.lineCap = "round";
ctx.lineJoin = "round";
ctx.strokeStyle = "#ff3b30";

let isDrawing = false;

// =================================
// 3. モード切り替え
// =================================

$("#tabDraw").on("click", function () {
  currentMode = "draw";

  $("#tabDraw").addClass("active");
  $("#tabSticker").removeClass("active");

  $("#drawPanel").css("display", "flex");
  $("#stickerPanel").hide();

  $("#tapGuide").text(
    "絵を描いたら、ツリーの好きな場所をタップして飾ろう"
  );
});

$("#tabSticker").on("click", function () {
  currentMode = "sticker";

  $("#tabSticker").addClass("active");
  $("#tabDraw").removeClass("active");

  $("#drawPanel").hide();
  $("#stickerPanel").css("display", "grid");

  $("#tapGuide").text(
    `シール（${selectedSticker}）を貼りたい場所をタップしよう`
  );
});

// =================================
// 4. シール選択
// =================================

$(".sticker-btn").on("click", function () {
  $(".sticker-btn").removeClass("selected");

  $(this).addClass("selected");

  selectedSticker = $(this).attr("data-sticker");

  $("#tapGuide").text(
    `シール（${selectedSticker}）を貼りたい場所をタップしよう`
  );
});

// =================================
// 5. 手書きキャンバス
// =================================

function getPos(e) {
  const rect = canvas.getBoundingClientRect();

  const point = e.originalEvent.touches
    ? e.originalEvent.touches[0] || e.originalEvent.changedTouches[0]
    : e;

  return {
    x: (point.clientX - rect.left) * canvas.width / rect.width,
    y: (point.clientY - rect.top) * canvas.height / rect.height
  };
}

$("#drawCanvas").on("mousedown touchstart", function (e) {
  e.preventDefault();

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

$(document).on("mouseup touchend touchcancel", function () {
  isDrawing = false;
});

// =================================
// 6. ペン色変更
// =================================

$(".color-btn").on("click", function () {
  $(".color-btn").removeClass("active");

  $(this).addClass("active");

  ctx.strokeStyle = $(this).attr("data-color");
});

// =================================
// 7. キャンバスクリア
// =================================

function clearCanvas() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  hasDrawn = false;
}

$("#clearCanvas").on("click", clearCanvas);

// =================================
// 8. HTMLエスケープ
// =================================

function escapeHTML(str) {
  return String(str || "").replace(/[&<>"']/g, function (m) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[m];
  });
}

// =================================
// 9. ツリーに飾りを投稿
// =================================

$("#treeStage").on("click", async function (e) {

  if (currentMode === "draw" && !hasDrawn) {
    alert("先に下の枠にオーナメントを描いてください。");
    return;
  }

  const rect = this.getBoundingClientRect();

  const xPercent =
    ((e.clientX - rect.left) / rect.width) * 100;

  const yPercent =
    ((e.clientY - rect.top) / rect.height) * 100;

  const userName =
    $("#name").val().trim() || "匿名";

  const comment =
    $("#text").val().trim();

  const postData = {
    name: userName,
    type: currentMode,
    actionText:
      currentMode === "draw"
        ? "手書きオーナメントを飾りました"
        : `${selectedSticker} のシールを貼りました`,
    text: comment,
    x: Number(xPercent.toFixed(1)),
    y: Number(yPercent.toFixed(1)),
    time: serverTimestamp()
  };

  if (currentMode === "draw") {
    postData.imageData = canvas.toDataURL("image/png");
  } else {
    postData.sticker = selectedSticker;
  }

  try {
    await addDoc(collection(db, COLLECTION_NAME), postData);

    if (currentMode === "draw") {
      clearCanvas();
    }

    $("#text").val("");

  } catch (error) {
    console.error("投稿エラー:", error);
    alert("投稿できませんでした。Firebaseの設定とFirestoreのルールを確認してください。");
  }
});

// =================================
// 10. コメントだけ投稿
// =================================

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
    time: serverTimestamp()
  };

  try {
    await addDoc(collection(db, COLLECTION_NAME), postData);
    $("#text").val("");

  } catch (error) {
    console.error("コメント投稿エラー:", error);
    alert("コメントを投稿できませんでした。");
  }
}

$("#send").on("click", sendMessage);

$("#text").on("keydown", function (e) {
  if (e.key === "Enter") {
    sendMessage();
  }
});

// =================================
// 11. 削除
// =================================

$(document).on("click", ".btn-delete", async function () {
  const docId = $(this).attr("data-id");

  if (!confirm("この飾り（またはコメント）を削除しますか？")) {
    return;
  }

  try {
    await deleteDoc(doc(db, COLLECTION_NAME, docId));
  } catch (error) {
    console.error("削除エラー:", error);
    alert("削除できませんでした。Firestoreのルールを確認してください。");
  }
});

// =================================
// 12. Firestoreデータ取得
// =================================

function treeDocuments(docs) {
  return docs.map((document) => {
    const data = document.data();

    return {
      id: document.id,
      name: data.name || "匿名",
      type: data.type || "chat",
      actionText: data.actionText || "",
      text: data.text || "",
      imageData: data.imageData || "",
      sticker: data.sticker || "",
      x: data.x,
      y: data.y,
      time: data.time
    };
  });
}

// =================================
// 13. ツリー描画
// =================================

function renderTree(items) {
  $("#treeStage .ornament-item").remove();

  const sortedItems = [...items].reverse();

  sortedItems.forEach((item) => {
    if (item.type === "chat") return;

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
      top: `${item.y}%`
    });

    $el.on("click", function (e) {
      e.stopPropagation();

      const timeStr =
        typeof formatTime === "function"
          ? formatTime(item.time)
          : "";

      const commentLine = item.text
        ? `\nコメント：「${item.text}」`
        : "";

      alert(
        `${item.name}（${timeStr}）\n${item.actionText}${commentLine}`
      );
    });

    $("#treeStage").append($el);
  });
}

// =================================
// 14. 履歴表示
// =================================

function historyElements(items) {
  return items.map((item) => {

    const isChat = item.type === "chat";

    const timeStr =
      typeof formatTime === "function"
        ? formatTime(item.time)
        : "";

    let thumbHTML = "";

    if (isChat) {
      thumbHTML = `<div class="log-thumb">💬</div>`;
    } else if (item.type === "draw") {
      thumbHTML = `
        <img class="log-thumb"
          src="${escapeHTML(item.imageData)}"
          alt="手書きオーナメント">
      `;
    } else {
      thumbHTML = `
        <div class="log-thumb">
          ${escapeHTML(item.sticker)}
        </div>
      `;
    }

    const actionHTML =
      !isChat && item.actionText
        ? `<div class="log-action">${escapeHTML(item.actionText)}</div>`
        : "";

    const commentHTML = item.text
      ? `<div class="log-comment">${escapeHTML(item.text)}</div>`
      : "";

    return `
      <li class="${isChat ? "chat-only" : ""}">
        ${thumbHTML}

        <div class="log-content">
          <div class="log-meta">
            <span class="log-user">
              ${escapeHTML(item.name)}
            </span>

            <div class="log-right">
              <span class="log-date">
                ${escapeHTML(timeStr)}
              </span>

              <button type="button"
                class="btn-delete"
                data-id="${escapeHTML(item.id)}">
                削除
              </button>
            </div>
          </div>

          ${actionHTML}
          ${commentHTML}
        </div>
      </li>
    `;
  });
}

// =================================
// 15. リアルタイム監視
// =================================

const q = query(
  collection(db, COLLECTION_NAME),
  orderBy("time", "desc")
);

onSnapshot(
  q,
  (querySnapshot) => {

    const items = treeDocuments(querySnapshot.docs);

    $("#historyCount").text(`${items.length}件`);

    renderTree(items);

    $("#output").html(historyElements(items));
  },

  (error) => {
    console.error("Firestore読み込みエラー:", error);

    $("#output").html(
      "<li>履歴を読み込めませんでした。Firebaseの設定を確認してください。</li>"
    );
  }
);

console.log("クリスマスツリーアプリが起動しました！");
