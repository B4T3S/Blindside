import { Controller } from "@hotwired/stimulus";

export class EditorController extends Controller {

  static targets = ["image", "url"]

  close() {
    this.element.remove();
  }

  updateImage(event) {
    const url = event.target.value;
    this.previewImage(url);
  }

  // TODO: Check the generated frontend URL.
  // It not starting with a host prevents saving right now.
  previewImage(url) {
    this.imageTarget.hidden = !url;
    this.imageTarget.src = url;
  }

  uploadImage(event) {
    const file = event.target.files[0];

    if (!file) {
      this.urlTarget.value = "";
      this.previewImage("");
      return;
    }

    const formData = new FormData();
    formData.append('uploaded_file', file);

    fetch('/admin/api/upload', {
      method: 'POST',
      body: formData
    }).then(response => {
      if (!response.ok) {
        this.urlTarget.value = "";
        this.previewImage("");
        throw new Error(`Upload failed! ${response.status}`);
      }

      return response.json();
    }).then(result => {
      if (!result.url) {
        return;
      }

      this.urlTarget.value = result.url;
      this.previewImage(result.url);
    });
  }
}
