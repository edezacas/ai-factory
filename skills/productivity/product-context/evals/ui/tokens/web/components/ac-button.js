// <ac-button>Save</ac-button>, <ac-button kind="danger">Cancel order</ac-button>
class AcButton extends HTMLElement {
  connectedCallback() {
    const color = this.getAttribute('kind') === 'danger' ? 'var(--ac-danger)' : 'var(--ac-primary)';
    this.innerHTML = `<button style="background: ${color}; color: var(--ac-on-primary); border-radius: var(--ac-radius)">${this.innerHTML}</button>`;
  }
}
customElements.define('ac-button', AcButton);
