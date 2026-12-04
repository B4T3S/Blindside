import { Application } from "@hotwired/stimulus";

import { AdminController } from "./stimulus/adminController.js";
import { EditorController } from "./stimulus/editorController.js";

window.Stimulus = Application.start();
Stimulus.register("admin", AdminController);
Stimulus.register("editor", EditorController);
