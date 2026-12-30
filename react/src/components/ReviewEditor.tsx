import type { Ref } from 'react';
import { HtmlEditor, Inject, Link, QuickToolbar, RichTextEditorComponent, Table, Toolbar } from '@syncfusion/ej2-react-richtexteditor';

const TOOLS = { items: ['Formats', 'Bold', 'Italic', '|', 'UnorderedList', 'OrderedList', '|', 'CreateLink', 'CreateTable', '|', 'Undo', 'Redo'] };
const FORMATS = { types: [{ text: 'Paragraph', value: 'P' }, { text: 'Heading', value: 'H3' }, { text: 'Subheading', value: 'H4' }], width: '110px' };

export default function ReviewEditor({ html, readOnly, editor, onReady }: { html: string; readOnly: boolean; editor: Ref<RichTextEditorComponent>; onReady: () => void }) {
  return (
    <RichTextEditorComponent id="review-editor" ref={editor} value={html} readonly={readOnly} enableHtmlSanitizer created={onReady} height={readOnly ? 'auto' : 380} cssClass={readOnly ? 'review-readonly' : 'review-editable'} placeholder="What moved, what slowed us, and what we decided" toolbarSettings={readOnly ? { enable: false } : TOOLS} format={FORMATS} htmlAttributes={{ 'aria-label': 'Review text' }}>
      <Inject services={[HtmlEditor, Toolbar, QuickToolbar, Link, Table]} />
    </RichTextEditorComponent>
  );
}
