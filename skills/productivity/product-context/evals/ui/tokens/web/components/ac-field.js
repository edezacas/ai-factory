// Label above its input: <ac-field label="Reference" name="reference"></ac-field>
class AcField extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `<label>${this.getAttribute('label')}<input name="${this.getAttribute('name')}"></label>`;
  }
}
customElements.define('ac-field', AcField);
