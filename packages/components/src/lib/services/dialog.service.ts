import { ApplicationRef, DestroyRef, EnvironmentInjector, Injectable, Injector, TemplateRef, Type, inject } from "@angular/core";
import { DIALOG_FRAME_REF, DIALOG_HOST, DialogRef } from "../components/dialog/dialog-ref";
import { DialogComponent } from "../components/dialog/dialog.component";
import { AttachedComponent, attachComponent, createDetachedComponent } from "../helpers/dynamic-component";
import { DialogContent, DialogContentContext, DialogOptions } from "../interfaces/dialog";

/** `nodes` are projected into the dialog body. */
interface DialogBody {
  readonly nodes: Node[];
  destroy(): void;
}

const DIALOG_INPUTS = [
  "header",
  "width",
  "position",
  "modal",
  "closable",
  "closeLabel",
  "closeOnEscape",
  "closeOnBackdropClick",
  "role",
  "ariaLabel",
  "ariaLabelledBy",
  "ariaDescribedBy",
  "hostClass",
] as const;

@Injectable({ providedIn: "root" })
export class DialogService {
  private readonly _appRef = inject(ApplicationRef);
  private readonly _injector = inject(EnvironmentInjector);

  private readonly _refs = new Set<Pick<DialogRef, "busy" | "close">>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this.closeAll());
  }

  public open<TResult = void, TData = unknown>(content: DialogContent<TResult, TData>, options: DialogOptions<TData> = {}): DialogRef<TResult, TData> {
    let host: AttachedComponent<DialogComponent> | null = null;
    const ref = new DialogRef<TResult, TData>(options.data as TData, () => host?.ref.setInput("open", false));
    const parent = options.injector ?? options.viewContainerRef?.injector ?? this._injector;
    // A view container inside another `<cube-dialog>` must not make the content's templates count as direct content of that one.
    const providers = [
      { provide: DialogRef, useValue: ref },
      { provide: DIALOG_HOST, useValue: null },
    ];
    const injector = Injector.create({ providers, parent });
    const body = this._createBody(content, ref, injector, options.inputs);
    // Only the frame sees the ref under DIALOG_FRAME_REF, so header/footer templates registered by the content reach it.
    const frameInjector = Injector.create({ providers: [{ provide: DIALOG_FRAME_REF, useValue: ref }], parent: injector });
    const attached = attachComponent(DialogComponent, { injector: frameInjector, viewContainerRef: options.viewContainerRef, projectableNodes: [body.nodes] });

    host = attached;

    for (const key of DIALOG_INPUTS) {
      if (options[key] !== undefined)
        attached.ref.setInput(key, options[key]);
    }

    attached.ref.setInput("open", !ref.closing());
    this._refs.add(ref);

    const frame = attached.ref.instance;

    frame.open.subscribe(() => ref.close());
    frame.closed.subscribe(() => attached.destroy());
    // Not on `closed`: the owner of a view container can destroy the frame without it ever closing.
    attached.ref.onDestroy(() => {
      this._refs.delete(ref);
      body.destroy();
      ref.settle();
    });

    return ref;
  }

  /** Their `closed` promises resolve with `undefined`. Dialogs that are `busy` stay open. */
  public closeAll(): void {
    this._refs.forEach((ref) => {
      if (!ref.busy())
        ref.close();
    });
  }

  private _createBody<TResult, TData>(
    content: DialogContent<TResult, TData>,
    ref: DialogRef<TResult, TData>,
    injector: Injector,
    inputs: Record<string, unknown> | undefined,
  ): DialogBody {
    if (content instanceof TemplateRef) {
      const context: DialogContentContext<TResult, TData> = { $implicit: ref, dialog: ref, close: (value?: TResult): void => ref.close(value) };
      const view = content.createEmbeddedView(context, injector);

      this._appRef.attachView(view);

      return { nodes: view.rootNodes as Node[], destroy: (): void => view.destroy() };
    }

    const componentRef = createDetachedComponent(content as Type<unknown>, injector);

    for (const [key, value] of Object.entries(inputs ?? {}))
      componentRef.setInput(key, value);

    return { nodes: [componentRef.location.nativeElement as Node], destroy: (): void => componentRef.destroy() };
  }
}
