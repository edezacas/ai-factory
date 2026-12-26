// Filter pill that opens its options: <ac-pill label="Status" options="open,shipped"></ac-pill>
class AcPill extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `<button aria-haspopup="listbox">${this.getAttribute('label')}</button>`;
  }
}
customElements.define('ac-pill', AcPill);
