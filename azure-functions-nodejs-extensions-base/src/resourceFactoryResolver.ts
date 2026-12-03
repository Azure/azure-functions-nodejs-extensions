// Copyright (c) .NET Foundation. All rights reserved.
// Licensed under the MIT License.

import { createRequire } from 'node:module';
import { join } from 'node:path';
import { ModelBindingData, ResourceFactory } from '../types';

const resourceFactoriesKey = Symbol.for('@azure/functions-extensions-base/resourceFactories');
const globalRegistry = globalThis as typeof globalThis & {
    [resourceFactoriesKey]?: Map<string, ResourceFactory>;
};

const baseDistFile = /[\\/]@azure[\\/]functions-extensions-base[\\/]dist[\\/][^\\/]+\.js$/;

interface LoadedResolver {
    resourceFactories?: unknown;
    hasResourceFactory(resourceType: string): boolean;
    createClient(resourceType: string, modelBindingData: ModelBindingData | ModelBindingData[]): unknown;
}

// Copies of base older than 0.3.1 keep factories in a private map, reachable only through Node's module cache.
// Copies that share the global map are skipped, so newer copies never query each other.
function findLegacyResolver(resourceType: string, sharedFactories: unknown): LoadedResolver | undefined {
    const moduleCache = createRequire(join(process.cwd(), 'index.js')).cache;
    for (const loaded of Object.values(moduleCache)) {
        if (!loaded || !baseDistFile.test(loaded.filename)) {
            continue;
        }
        const exported = loaded.exports as { ResourceFactoryResolver?: { getInstance?: () => LoadedResolver } };
        const resolver = exported.ResourceFactoryResolver?.getInstance?.();
        if (resolver && resolver.resourceFactories !== sharedFactories && resolver.hasResourceFactory(resourceType)) {
            return resolver;
        }
    }
    return undefined;
}

export class ResourceFactoryResolver {
    private static instance: ResourceFactoryResolver;
    private resourceFactories: Map<string, ResourceFactory>;

    /**
     * Private constructor to enforce singleton pattern
     */
    private constructor() {
        this.resourceFactories = globalRegistry[resourceFactoriesKey] ??= new Map<string, ResourceFactory>();
    }

    /**
     * Gets the singleton instance of the registry
     * @returns The singleton instance
     */
    static getInstance(): ResourceFactoryResolver {
        if (!ResourceFactoryResolver.instance) {
            ResourceFactoryResolver.instance = new ResourceFactoryResolver();
        }
        return ResourceFactoryResolver.instance;
    }

    /**
     * Registers a factory for a specific type.
     * @param resourceType The type of the resource factory to check for.
     * @param factory The factory function to create instances of the type.
     */
    registerResourceFactory(resourceType: string, factory: ResourceFactory): void {
        if (this.resourceFactories.has(resourceType)) {
            throw new Error(`Factory for type "${resourceType}" is already registered.`);
        }
        this.resourceFactories.set(resourceType, factory);
    }

    /**
     * Creates a client instance for the specified resource type using the provided model binding data.
     *
     * @param resourceType - The type of the resource for which the client is being created.
     * @param modelBindingData - The data required to bind the model for the resource.
     * @returns An instance of the client for the specified resource type.
     * @throws Error - If no factory is registered for the specified resource type.
     */
    createClient(resourceType: string, modelBindingData: ModelBindingData | ModelBindingData[]): unknown {
        const resourceFactory = this.resourceFactories.get(resourceType);
        if (resourceFactory) {
            return resourceFactory(modelBindingData);
        }
        const legacyResolver = findLegacyResolver(resourceType, this.resourceFactories);
        if (legacyResolver) {
            return legacyResolver.createClient(resourceType, modelBindingData);
        }
        throw new Error(
            `Factory for type "${resourceType}" is not registered. Register a factory implementation before creating clients.`
        );
    }

    /**
     * Checks if a resource factory of the specified type exists.
     *
     * @param tyresourceTypepe - The type of the resource factory to check for.
     * @returns A boolean indicating whether a resource factory of the specified type exists.
     */
    hasResourceFactory(resourceType: string): boolean {
        return (
            this.resourceFactories.has(resourceType) ||
            findLegacyResolver(resourceType, this.resourceFactories) !== undefined
        );
    }
}
