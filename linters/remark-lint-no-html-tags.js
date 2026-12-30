import { remark } from 'remark'
import remarkGfm from 'remark-gfm'
import { visit } from 'unist-util-visit'

// A fragment after <Table /> cannot start document frontmatter.
const markdownFragmentParser = remark().use(remarkGfm)

const remarkLintNoHtmlTags = (severity = 'warning') => {
  return (tree, file) => {
    // Handle both array format [severity] and direct severity string
    const actualSeverity = Array.isArray(severity) ? severity[0] : severity

    // Custom components that are allowed
    const allowedComponents = [
      'herosimple', 'resources', 'inlinealert', 'getcredential',
      'discoverblock', 'announcement', 'carousel', 'summary',
      'infocard', 'embed', 'redoclyapiblock', 'codeblock',
      'list', 'horizontalline', 'tab', 'columns', 'details',
      'hero', 'title', 'superhero', 'edition', 'fragment', 'accordionitem', 'accordion', 'iframe', 'cards', 'changelog'
    ]

    // Visit all HTML nodes to find unauthorized HTML tags
    visit(tree, 'html', function checkHtmlTags(node, _index, parent, lineOffset = 0) {
      const content = node.value

      const tableTag = parent?.type === 'root'
        && /^\s*<Table(?:\s(?:[^"'<>]|"[^"]*"|'[^']*')*)?\/>[ \t]*(?=\r\n?|\n|$)/.exec(content)
      if (tableTag) {
        // Keep the newline so a mid-document BOM isn't stripped by Remark.
        const markdown = content.slice(tableTag[0].length)
        if (markdown) {
          const tagLineBreaks = (tableTag[0].match(/\r\n?|\n/g) ?? []).length
          const markdownLineOffset = node.position.start.line - 1 + lineOffset + tagLineBreaks
          visit(markdownFragmentParser.parse(markdown), 'html', (child, index, parent) => {
            checkHtmlTags(child, index, parent, markdownLineOffset)
          })
        }
        return
      }

      // Check for any HTML tags that aren't custom components
      const htmlTagRegex = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)(?:\s+[^>]*)?(\/?)\s*>/g
      let match

      while ((match = htmlTagRegex.exec(content)) !== null) {
        const [fullTag, isClosing, tagName, isSelfClosing] = match

        // Skip if this tag is in the allowed components list
        if (allowedComponents.includes(tagName.toLowerCase())) {
          continue
        }

        // This is an unauthorized HTML tag - flag it
        const position = {
          start: {
            line: node.position.start.line + lineOffset,
            column: node.position.start.column + match.index + 1
          },
          end: {
            line: node.position.start.line + lineOffset,
            column: node.position.start.column + match.index + fullTag.length
          }
        }

        let message = `HTML tag <${tagName}> is not allowed. Only custom components are permitted.`

        if (isClosing) {
          message = `HTML closing tag </${tagName}> is not allowed. Only custom components are permitted.`
        } else if (isSelfClosing || fullTag.endsWith('/>')) {
          message = `<${tagName}/> is not allowed. Only custom components are permitted.`
        }

        if (actualSeverity === 'error') {
          file.fail(message, position, 'remark-lint:no-html-tags')
        } else {
          file.message(message, position, 'remark-lint:no-html-tags')
        }
      }
    })
  }
}

export default remarkLintNoHtmlTags
