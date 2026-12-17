/**
 * Framework-independent core of n8n-nodes-qa-toolkit. Nothing in core/ imports n8n,
 * so it can be unit-tested and reused (CLI, other automation tools) on its own.
 */
export * as assert from './assert';
export * as diff from './diff';
export * as sla from './sla';
export * as testdata from './testdata';
export * from './registry';
export * from './params';
