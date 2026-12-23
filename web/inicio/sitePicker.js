/**
 * The list of landing sites at the bottom of the start screen. Every site has a number on the Moon, and this list says
 * which site it is; choosing here or on the Moon is the same. On a narrow screen it is a strip that slides sideways,
 * and `toggle` opens it into the whole list, one site under another.
 * @param {HTMLElement} root
 * @param {{onSelect: (index: number) => void, toggle?: HTMLButtonElement, onToggle?: (open: boolean) => void}} options
 */
export function createSitePicker(root, { onSelect, toggle = null, onToggle = () => {} }) {
  let buttons = [];
  let selected = -1;
  let open = false;
  let labels = { show: '', hide: '' };

  function mark() {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === selected)));
  }

  function showToggle() {
    root.classList.toggle('open', open);
    if (!toggle) return;
    toggle.textContent = open ? labels.hide : labels.show;
    toggle.setAttribute('aria-expanded', String(open));
  }

  function setOpen(next) {
    if (next === open) return;
    open = next;
    showToggle();
    onToggle(open);
  }
  toggle?.addEventListener('click', () => setOpen(!open));

  return {
    /**
     * @param {string[]} names in the order of the rings, in the active language
     * @param {{show: string, hide: string}} [toggleLabels] what the button of the whole list says
     * @param {string[]} [notes] a remark on the sites that cannot be entered now, '' on the others
     */
    render(names, toggleLabels = labels, notes = []) {
      labels = toggleLabels;
      buttons = names.map((name, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        const number = document.createElement('b');
        number.textContent = String(i + 1);
        const text = document.createElement('span');
        text.textContent = name;
        button.append(number, text);
        if (notes[i]) {
          const note = document.createElement('small');
          note.textContent = notes[i];
          button.classList.add('away');
          button.append(note);
        }
        button.addEventListener('click', () => onSelect(i));
        return button;
      });
      root.replaceChildren(...buttons);
      mark();
      showToggle();
    },
    /** @param {number} index the chosen site, or -1 for none */
    select(index) {
      selected = index;
      setOpen(false);
      mark();
      buttons[index]?.scrollIntoView?.({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    },
    isOpen: () => open,
    open: () => setOpen(true),
    close: () => setOpen(false),
  };
}
