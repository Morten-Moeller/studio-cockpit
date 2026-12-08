import type { ComponentType, LazyExoticComponent } from 'react';
import { WidgetType } from '@studio-cockpit/schema';

export interface WidgetDefinition {
  type: WidgetType;
  component: LazyExoticComponent<ComponentType>;
}

export type WidgetDefinitions = ReadonlyMap<WidgetType, WidgetDefinition>;

const LAZY_TYPE = Symbol.for('react.lazy');

function isLazyComponent(value: unknown): value is LazyExoticComponent<ComponentType> {
  return (
    typeof value === 'object' &&
    value !== null &&
    '$$typeof' in value &&
    value.$$typeof === LAZY_TYPE
  );
}

function readDefinition(path: string, module: unknown): WidgetDefinition {
  const widget: unknown =
    typeof module === 'object' && module !== null && 'widget' in module ? module.widget : undefined;
  if (typeof widget !== 'object' || widget === null) {
    throw new Error(`${path} exports no widget.`);
  }
  const type = WidgetType.safeParse('type' in widget ? widget.type : undefined);
  if (!type.success) {
    throw new Error(`${path}: widget.type is not a WidgetType.`);
  }
  const component = 'component' in widget ? widget.component : undefined;
  if (!isLazyComponent(component)) {
    throw new Error(`${path}: widget.component is not a React.lazy component.`);
  }
  return { type: type.data, component };
}

export function collectWidgetDefinitions(modules: Record<string, unknown>): WidgetDefinitions {
  const definitions = new Map<WidgetType, WidgetDefinition>();
  for (const [path, module] of Object.entries(modules)) {
    const definition = readDefinition(path, module);
    if (definitions.has(definition.type)) {
      throw new Error(`${path}: the widget type ${definition.type} is registered twice.`);
    }
    definitions.set(definition.type, definition);
  }
  return definitions;
}

export const widgetDefinitions: WidgetDefinitions = collectWidgetDefinitions(
  import.meta.glob('../widgets/*/widget.tsx', { eager: true }),
);
