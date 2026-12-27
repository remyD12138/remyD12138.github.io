import { visit } from 'unist-util-visit';

/**
 * Small presentation tweaks for Markdown content:
 * - wrap tables so wide tables scroll inside their own frame, not the page
 * - lazy-load in-article images and give links a safe external target policy
 */
export default function rehypeBlog() {
  return (tree) => {
    visit(tree, 'element', (node, index, parent) => {
      if (!parent || typeof index !== 'number') return;

      if (node.tagName === 'table') {
        parent.children[index] = {
          type: 'element',
          tagName: 'div',
          properties: { className: ['table-scroll'], tabIndex: 0, role: 'region', ariaLabel: '可横向滚动的表格' },
          children: [node],
        };
        return;
      }

      if (node.tagName === 'img') {
        node.properties = {
          ...node.properties,
          loading: 'lazy',
          decoding: 'async',
        };
      }

      if (node.tagName === 'a' && typeof node.properties?.href === 'string') {
        const href = node.properties.href;
        if (/^https?:\/\//i.test(href)) {
          node.properties.target = '_blank';
          node.properties.rel = ['noopener', 'noreferrer'];
        }
      }
    });
  };
}
