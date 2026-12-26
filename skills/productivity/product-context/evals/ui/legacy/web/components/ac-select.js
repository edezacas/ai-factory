// Searchable select with keyboard support: <ac-select name="customer" source="/api/customers"></ac-select>
class AcSelect extends HTMLElement {
  connectedCallback() {
    const list = `${this.getAttribute('name')}-options`;
    this.innerHTML = `<input role="combobox" aria-expanded="false" list="${list}"><datalist id="${list}"></datalist>`;
  }
}
customElements.define('ac-select', AcSelect);
