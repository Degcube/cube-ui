import { Pipe, PipeTransform } from "@angular/core";
import { formatText } from "../../helpers/texts";

@Pipe({ name: "cubeText" })
export class FormatTextPipe implements PipeTransform {
  public transform(text: string, values: Readonly<Record<string, string | number>>): string {
    return formatText(text, values);
  }
}
