const dialog = document.querySelector("#confirm-dialog");
const toast = document.querySelector("#toast");
let pendingCard = null;
let toastTimer;

function notify(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2600);
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const card = button.closest(".team-card");
  switch (button.dataset.action) {
    case "back":
      location.href = "../index.html";
      break;
    case "join":
      button.textContent = "已加入组队";
      button.disabled = true;
      notify("已加入组队 · 本地演示");
      break;
    case "cancel":
      pendingCard = card;
      dialog.showModal();
      break;
    case "dismiss":
      dialog.close();
      break;
    case "confirm-cancel":
      if (pendingCard) {
        const actions = pendingCard.querySelector(".buttons");
        actions.innerHTML = '<button class="primary" data-action="join">一键上车</button>';
        pendingCard.querySelector(".me")?.remove();
        pendingCard = null;
      }
      dialog.close();
      notify("已取消组队 · 本地演示");
      break;
    case "launch":
      notify("打开王者荣耀 · 游戏唤起待接入");
      break;
    case "activity":
      notify("游戏动态 · 该节点未提供后续页面");
      break;
    case "more":
      notify("群聊更多操作 · 该节点未提供后续页面");
      break;
  }
});

dialog.addEventListener("click", (event) => {
  if (event.target !== dialog) return;
  const bounds = dialog.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right ||
      event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
});
