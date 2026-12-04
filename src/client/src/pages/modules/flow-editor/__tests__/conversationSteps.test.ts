import { expect, test } from 'bun:test';
import { conversationSteps, type FlowGraph } from '../flowEditorModel';

const graph: FlowGraph = {
  start: 'ask',
  nodes: [
    { id: 'end', type: 'message', text: 'Thanks' },
    { id: 'ask', type: 'input', text: 'Name?', next: 'end' },
  ],
};

test('conversation editor follows the links regardless of node storage order', () => {
  expect(conversationSteps(graph)?.map((step) => step.id)).toEqual(['ask', 'end']);
});
test('branches, cycles and disconnected nodes stay in the full editor', () => {
  expect(conversationSteps({ ...graph, start: 'end' })).toBeNull();
  expect(
    conversationSteps({ ...graph, nodes: [{ ...graph.nodes[0], next: 'ask' }, graph.nodes[1]] }),
  ).toBeNull();
  expect(
    conversationSteps({
      ...graph,
      nodes: [{ ...graph.nodes[0], buttons: [{ text: 'Again', next: 'ask' }] }, graph.nodes[1]],
    }),
  ).toBeNull();
});
