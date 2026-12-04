// Firestore の時刻を「2026/11/27 14:05」の形の文字にする関数
// 中身は読まなくて OK！ formatTime(時刻) と書けば使える
function formatTime(time) {
  // 送信した直後は、まだサーバの時刻が決まっていない（null）
  if (!time) {
    return "送信中…";
  }
  const date = time.toDate();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const h = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return y + "/" + m + "/" + d + " " + h + ":" + min;
}
