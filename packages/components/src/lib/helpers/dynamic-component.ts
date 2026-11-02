import { DOCUMENT } from "@angular/common";
import { ApplicationRef, ComponentRef, EnvironmentInjector, Injector, Type, ViewContainerRef, createComponent } from "@angular/core";

export interface AttachComponentOptions {
  /** Element injector of the new component; also used to look up `ApplicationRef` and the document when no view container is given. */
  injector: Injector;
  viewContainerRef?: ViewContainerRef;
  projectableNodes?: Node[][];
}

export interface AttachedComponent<C> {
  readonly ref: ComponentRef<C>;
  destroy(): void;
}

/** Creates a component in no view container: it takes part in change detection through the application, its element is the caller's to place. */
export function createDetachedComponent<C>(type: Type<C>, injector: Injector, projectableNodes?: Node[][]): ComponentRef<C> {
  const ref = createComponent(type, { environmentInjector: injector.get(EnvironmentInjector), elementInjector: injector, projectableNodes });

  injector.get(ApplicationRef).attachView(ref.hostView);

  return ref;
}

/**
 * Creates a component outside of any template (services that open dialogs, toasts, …): in the given view container, or
 * appended to `document.body`.
 */
export function attachComponent<C>(type: Type<C>, options: AttachComponentOptions): AttachedComponent<C> {
  const { injector, viewContainerRef, projectableNodes } = options;

  if (viewContainerRef) {
    const ref = viewContainerRef.createComponent(type, { injector, projectableNodes });

    return { ref, destroy: (): void => ref.destroy() };
  }

  const ref = createDetachedComponent(type, injector, projectableNodes);
  const element = ref.location.nativeElement as HTMLElement;

  injector.get(DOCUMENT).body.appendChild(element);

  return {
    ref,
    destroy: (): void => {
      ref.destroy();
      element.remove();
    },
  };
}
