/**
 * The list of landing sites at the bottom of the start screen. The rings on the Moon are close together near the pole,
 * so every ring has a number and this list says which site it is; choosing here or on the Moon is the same.
 * @param {HTMLElement} root
 * @param {{onSelect: (index: number) => void}} options
 */
export function createSitePicker(root, { onSelect }) {
  let buttons = [];
  let selected = -1;

  function mark() {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === selected)));
  }

  return {
    /** @param {string[]} names in the order of the rings, in the active language */
    render(names) {
      buttons = names.map((name, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        const number = document.createElement('b');
        number.textContent = String(i + 1);
        const text = document.createElement('span');
        text.textContent = name;
        button.append(number, text);
        button.addEventListener('click', () => onSelect(i));
        return button;
      });
      root.replaceChildren(...buttons);
      mark();
    },
    /** @param {number} index the chosen site, or -1 for none */
    select(index) {
      selected = index;
      mark();
      buttons[index]?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    },
  };
}
