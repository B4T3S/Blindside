import { Controller } from "@hotwired/stimulus";

export class AdminController extends Controller {
  selectMedia(event) {
    window.location.replace(`/admin/media/${event.currentTarget.dataset.id}`);
  }

  selectCategory(event) {
    window.location.replace(`/admin/media/${event.params.media}/${event.params.category}`)
  }

  selectOption(event) {
    window.location.replace(`/admin/media/${event.params.media}/${event.params.category}/${event.params.option}`);
  }

  addMedia() {
    this.openEditor('new', 'media');
  }

  editMedia(event) {
    this.openEditor('edit', 'media', event.params.media);
  }

  addCategory(event) {
    this.openEditor('new', 'category', event.params.media);
  }

  editCategory(event) {
    this.openEditor('edit', 'category', event.params.category);
  }

  addOption(event) {
    this.openEditor('new', 'option', event.params.category);
  }

  editOption(event) {
    this.openEditor('edit', 'option', event.params.option);
  }

  openEditor(mode, type, id) {
    const url = `/admin/media/editor/${mode}/${type}${id ? '/' + id : ''}`;
    fetch(url)
      .then(response => response.text())
      .then(result => {
        document.querySelector('body').insertAdjacentHTML('beforeend', result);
    });
  }
}
