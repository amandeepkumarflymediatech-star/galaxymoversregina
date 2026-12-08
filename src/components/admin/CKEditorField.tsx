'use client';

import 'ckeditor5/ckeditor5.css';
import {
  Alignment,
  BlockQuote,
  Bold,
  ClassicEditor,
  Essentials,
  FileRepository,
  GeneralHtmlSupport,
  Heading,
  HorizontalLine,
  Image,
  ImageInsert,
  ImageToolbar,
  ImageUpload,
  Italic,
  Link,
  List,
  Paragraph,
  RemoveFormat,
  SourceEditing,
  Strikethrough,
  Table,
  TableToolbar,
  Underline,
  Undo,
  type Editor,
  type FileLoader,
  type UploadAdapter,
} from 'ckeditor5';
import { useEffect, useRef } from 'react';

interface CKEditorFieldProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

class LocalAdminUploadAdapter implements UploadAdapter {
  private loader: FileLoader;
  private controller = new AbortController();

  constructor(loader: FileLoader) {
    this.loader = loader;
  }

  async upload(): Promise<{ default: string }> {
    const file = await this.loader.file;
    if (!file) throw new Error('No file to upload.');

    const fd = new FormData();
    fd.append('file', file);

    const res = await fetch('/api/admin/upload/', {
      method: 'POST',
      body: fd,
      signal: this.controller.signal,
    });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      throw new Error(data.error || 'Image upload failed.');
    }
    return { default: data.url };
  }

  abort(): void {
    this.controller.abort();
  }
}

function LocalUploadAdapterPlugin(editor: Editor) {
  const fileRepo = editor.plugins.get(FileRepository);
  fileRepo.createUploadAdapter = (loader: FileLoader) => new LocalAdminUploadAdapter(loader);
}

export default function CKEditorField({
  value,
  onChange,
  placeholder = 'Write your article content here...',
}: CKEditorFieldProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<ClassicEditor | null>(null);
  const onChangeRef = useRef(onChange);
  const latestValueRef = useRef(value);
  const isInternalChangeRef = useRef(false);

  onChangeRef.current = onChange;
  latestValueRef.current = value;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    const editorEl = document.createElement('div');
    host.innerHTML = '';
    host.appendChild(editorEl);

    ClassicEditor.create(editorEl, {
      licenseKey: 'GPL',
      initialData: latestValueRef.current || '',
      placeholder,
      plugins: [
        Essentials,
        Paragraph,
        Heading,
        Bold,
        Italic,
        Underline,
        Strikethrough,
        Alignment,
        Link,
        List,
        BlockQuote,
        Table,
        TableToolbar,
        FileRepository,
        Image,
        ImageUpload,
        ImageInsert,
        ImageToolbar,
        HorizontalLine,
        RemoveFormat,
        GeneralHtmlSupport,
        SourceEditing,
        Undo,
      ],
      extraPlugins: [LocalUploadAdapterPlugin],
      toolbar: [
        'undo',
        'redo',
        '|',
        'heading',
        '|',
        'bold',
        'italic',
        'underline',
        'strikethrough',
        'removeFormat',
        '|',
        'link',
        'bulletedList',
        'numberedList',
        'alignment',
        '|',
        'blockQuote',
        'insertTable',
        'insertImage',
        'horizontalLine',
        '|',
        'sourceEditing',
      ],
      heading: {
        options: [
          { model: 'paragraph', title: 'Paragraph', class: 'ck-heading_paragraph' },
          { model: 'heading2', view: 'h2', title: 'Heading 2', class: 'ck-heading_heading2' },
          { model: 'heading3', view: 'h3', title: 'Heading 3', class: 'ck-heading_heading3' },
          { model: 'heading4', view: 'h4', title: 'Heading 4', class: 'ck-heading_heading4' },
        ],
      },
      image: {
        toolbar: ['imageTextAlternative'],
      },
      table: {
        contentToolbar: ['tableColumn', 'tableRow', 'mergeTableCells'],
      },
      htmlSupport: {
        allow: [
          {
            name: /.*/,
            attributes: true,
            classes: true,
            styles: true,
          },
        ],
      },
    })
      .then((editor) => {
        if (cancelled) {
          editor.destroy().catch(() => {});
          return;
        }
        editorRef.current = editor;
        editor.model.document.on('change:data', () => {
          isInternalChangeRef.current = true;
          onChangeRef.current(editor.getData());
          isInternalChangeRef.current = false;
        });
      })
      .catch((err) => {
        console.error('CKEditor initialization error:', err);
      });

    return () => {
      cancelled = true;
      const inst = editorRef.current;
      editorRef.current = null;
      if (inst) {
        inst.destroy().catch(() => {});
      }
      if (host) {
        host.innerHTML = '';
      }
    };
  }, [placeholder]);

  useEffect(() => {
    const inst = editorRef.current;
    if (!inst || isInternalChangeRef.current) return;
    if (inst.getData() !== value) {
      inst.setData(value || '');
    }
  }, [value]);

  return <div ref={hostRef} className="admin-ckeditor-wrap" />;
}
