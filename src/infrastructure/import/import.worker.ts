import { parseOBJ } from "./obj";
import { messageOf } from "../../domain/validation/errors";
self.onmessage = (event: MessageEvent<{ text: string; name: string; id: string }>) => {
  try {
    const { text, name, id } = event.data;
    self.postMessage({ kind: "result", mesh: parseOBJ(text, name, id) });
  } catch (error) {
    self.postMessage({ kind: "error", message: messageOf(error) });
  }
};
