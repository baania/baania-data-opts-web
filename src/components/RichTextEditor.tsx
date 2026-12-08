import { useEffect, useRef, useState } from 'react'
import { useEditor, EditorContent, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import TextAlign from '@tiptap/extension-text-align'
import Placeholder from '@tiptap/extension-placeholder'
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link as LinkIcon,
  Unlink,
  Image as ImageIcon,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Undo2,
  Redo2,
  Pilcrow,
  RemoveFormatting,
  X
} from 'lucide-react'
import ImageUploader, { type UploadedImageResult } from './ImageUploader'

export interface EditorImageOption {
  url: string
  thumbnail?: string
  title?: string
}

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  // รูปที่อัปโหลด/ใส่ไว้แล้ว (main + content) ให้เลือกแทรกในเนื้อหา
  imageOptions?: EditorImageOption[]
  // ถ้ากำหนด จะมีกล่องอัปโหลดในตัวเลือกรูป (เช่น 'article_content')
  uploadType?: string
  // ส่งรูปที่อัปโหลดใหม่กลับให้ parent (เพื่อเพิ่มเข้าแกลเลอรี)
  onImagesUploaded?: (imgs: UploadedImageResult[]) => void
}

// ── Toolbar button ─────────────────────────────────────────────────────
function ToolBtn({
  onClick,
  active,
  disabled,
  title,
  children
}: {
  onClick: () => void
  active?: boolean
  disabled?: boolean
  title: string
  children: React.ReactNode
}) {
  return (
    <button
      type='button'
      onMouseDown={(e) => e.preventDefault()} // keep selection
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`inline-flex items-center justify-center w-8 h-8 rounded-lg transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
        active
          ? 'bg-blue-600 text-white shadow-sm'
          : 'text-slate-600 hover:bg-slate-100'
      }`}
    >
      {children}
    </button>
  )
}

function Divider() {
  return <span className='w-px h-6 bg-slate-200 mx-1 self-center' />
}

// ── Toolbar ────────────────────────────────────────────────────────────
function Toolbar({
  editor,
  imageOptions = [],
  uploadType,
  onImagesUploaded
}: {
  editor: Editor
  imageOptions?: EditorImageOption[]
  uploadType?: string
  onImagesUploaded?: (imgs: UploadedImageResult[]) => void
}) {
  const [showImagePicker, setShowImagePicker] = useState(false)
  const [manualUrl, setManualUrl] = useState('')

  const insertImage = (url: string) => {
    const u = url.trim()
    if (!u) return
    editor.chain().focus().setImage({ src: u }).run()
    setShowImagePicker(false)
    setManualUrl('')
  }

  const setLink = () => {
    const prev = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('ใส่ลิงก์ (URL):', prev || 'https://')
    if (url === null) return // cancelled
    if (url.trim() === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }
    editor
      .chain()
      .focus()
      .extendMarkRange('link')
      .setLink({ href: url.trim() })
      .run()
  }

  return (
    <div className='flex flex-wrap items-center gap-0.5 border-b border-slate-200 bg-slate-50/80 px-2 py-1.5 sticky top-0 z-10'>
      <ToolBtn
        title='เลิกทำ'
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
      >
        <Undo2 className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn
        title='ทำซ้ำ'
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
      >
        <Redo2 className='w-4 h-4' />
      </ToolBtn>

      <Divider />

      <ToolBtn
        title='ย่อหน้าปกติ'
        active={editor.isActive('paragraph') && !editor.isActive('heading')}
        onClick={() => editor.chain().focus().setParagraph().run()}
      >
        <Pilcrow className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn
        title='หัวข้อใหญ่ (H2)'
        active={editor.isActive('heading', { level: 2 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
      >
        <Heading2 className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn
        title='หัวข้อย่อย (H3)'
        active={editor.isActive('heading', { level: 3 })}
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
      >
        <Heading3 className='w-4 h-4' />
      </ToolBtn>

      <Divider />

      <ToolBtn
        title='ตัวหนา'
        active={editor.isActive('bold')}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn
        title='ตัวเอียง'
        active={editor.isActive('italic')}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn
        title='ขีดเส้นใต้'
        active={editor.isActive('underline')}
        onClick={() => editor.chain().focus().toggleUnderline().run()}
      >
        <UnderlineIcon className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn
        title='ขีดฆ่า'
        active={editor.isActive('strike')}
        onClick={() => editor.chain().focus().toggleStrike().run()}
      >
        <Strikethrough className='w-4 h-4' />
      </ToolBtn>

      <Divider />

      <ToolBtn
        title='รายการแบบจุด'
        active={editor.isActive('bulletList')}
        onClick={() => editor.chain().focus().toggleBulletList().run()}
      >
        <List className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn
        title='รายการแบบตัวเลข'
        active={editor.isActive('orderedList')}
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
      >
        <ListOrdered className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn
        title='คำพูด/อ้างอิง'
        active={editor.isActive('blockquote')}
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
      >
        <Quote className='w-4 h-4' />
      </ToolBtn>

      <Divider />

      <ToolBtn
        title='ชิดซ้าย'
        active={editor.isActive({ textAlign: 'left' })}
        onClick={() => editor.chain().focus().setTextAlign('left').run()}
      >
        <AlignLeft className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn
        title='กึ่งกลาง'
        active={editor.isActive({ textAlign: 'center' })}
        onClick={() => editor.chain().focus().setTextAlign('center').run()}
      >
        <AlignCenter className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn
        title='ชิดขวา'
        active={editor.isActive({ textAlign: 'right' })}
        onClick={() => editor.chain().focus().setTextAlign('right').run()}
      >
        <AlignRight className='w-4 h-4' />
      </ToolBtn>

      <Divider />

      <ToolBtn
        title='แทรกลิงก์'
        active={editor.isActive('link')}
        onClick={setLink}
      >
        <LinkIcon className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn
        title='ลบลิงก์'
        disabled={!editor.isActive('link')}
        onClick={() => editor.chain().focus().unsetLink().run()}
      >
        <Unlink className='w-4 h-4' />
      </ToolBtn>
      <ToolBtn title='แทรกรูปภาพ' onClick={() => setShowImagePicker(true)}>
        <ImageIcon className='w-4 h-4' />
      </ToolBtn>

      <Divider />

      <ToolBtn
        title='ล้างรูปแบบ'
        onClick={() =>
          editor.chain().focus().unsetAllMarks().clearNodes().run()
        }
      >
        <RemoveFormatting className='w-4 h-4' />
      </ToolBtn>

      {/* ── ตัวเลือกรูปภาพ (แกลเลอรีรูปที่อัปโหลดไว้) ── */}
      {showImagePicker && (
        <div
          className='fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4'
          onMouseDown={() => setShowImagePicker(false)}
        >
          <div
            className='bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[80vh] overflow-y-auto'
            onMouseDown={(e) => e.stopPropagation()}
          >
            <div className='flex items-center justify-between px-5 py-4 border-b border-slate-100 sticky top-0 bg-white'>
              <h3 className='text-sm font-semibold text-slate-800'>
                แทรกรูปภาพ
              </h3>
              <button
                type='button'
                onClick={() => setShowImagePicker(false)}
                className='p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-all cursor-pointer'
              >
                <X className='w-4 h-4' />
              </button>
            </div>

            <div className='p-5 space-y-5'>
              {/* อัปโหลดรูปใหม่ */}
              {uploadType && (
                <div>
                  <p className='text-xs font-semibold text-slate-500 mb-2'>
                    อัปโหลดรูปใหม่
                  </p>
                  <ImageUploader
                    type={uploadType}
                    multiple
                    onUploaded={(imgs) => onImagesUploaded?.(imgs)}
                    hint='อัปโหลดแล้วรูปจะมาแสดงด้านล่างให้เลือกแทรก'
                  />
                </div>
              )}

              {/* แกลเลอรีรูปที่มีอยู่ */}
              <div>
                <p className='text-xs font-semibold text-slate-500 mb-2'>
                  เลือกจากรูปที่อัปโหลดไว้ ({imageOptions.length})
                </p>
                {imageOptions.length === 0 ? (
                  <div className='flex flex-col items-center gap-2 py-8 text-slate-400'>
                    <ImageIcon className='w-8 h-8' />
                    <p className='text-sm'>
                      ยังไม่มีรูป — อัปโหลดด้านบน หรือเพิ่มที่แท็บ "รูปภาพ"
                    </p>
                  </div>
                ) : (
                  <div className='grid grid-cols-3 sm:grid-cols-4 gap-3'>
                    {imageOptions.map((opt, i) => (
                      <button
                        key={`${opt.url}-${i}`}
                        type='button'
                        onClick={() => insertImage(opt.url)}
                        title={opt.title || opt.url}
                        className='group relative aspect-square rounded-xl overflow-hidden border border-slate-200 hover:border-blue-500 hover:ring-2 hover:ring-blue-500/20 transition-all cursor-pointer'
                      >
                        <img
                          src={opt.thumbnail || opt.url}
                          alt={opt.title || ''}
                          className='w-full h-full object-cover'
                          loading='lazy'
                        />
                        <span className='absolute inset-0 bg-blue-600/0 group-hover:bg-blue-600/10 transition-colors' />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* ใส่ URL เอง */}
              <div>
                <p className='text-xs font-semibold text-slate-500 mb-2'>
                  หรือใส่ URL เอง
                </p>
                <div className='flex gap-2'>
                  <input
                    type='text'
                    value={manualUrl}
                    onChange={(e) => setManualUrl(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        insertImage(manualUrl)
                      }
                    }}
                    placeholder='https://...'
                    className='flex-1 px-3 py-2 rounded-lg border border-slate-200 bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none text-sm'
                  />
                  <button
                    type='button'
                    onClick={() => insertImage(manualUrl)}
                    disabled={!manualUrl.trim()}
                    className='px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer'
                  >
                    แทรก
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Main editor ────────────────────────────────────────────────────────
export default function RichTextEditor({
  value,
  onChange,
  placeholder,
  imageOptions = [],
  uploadType,
  onImagesUploaded
}: RichTextEditorProps) {
  // Tracks the HTML we last emitted so external value changes (e.g. loading an
  // article for edit) re-sync the editor, but the user's own typing doesn't.
  const lastHtml = useRef(value)

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' }
        }
      }),
      Image.configure({ inline: false, HTMLAttributes: { loading: 'lazy' } }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      Placeholder.configure({
        placeholder: placeholder || 'เริ่มเขียนเนื้อหาบทความ…'
      })
    ],
    content: value || '',
    editorProps: {
      attributes: {
        class: 'tiptap px-4 py-3 text-sm text-slate-800 focus:outline-none'
      }
    },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML()
      // Treat an "empty" doc as empty string so required-checks behave.
      const normalized = html === '<p></p>' ? '' : html
      lastHtml.current = normalized
      onChange(normalized)
    }
  })

  // Re-sync when the parent replaces the value from outside (edit load / reset)
  useEffect(() => {
    if (!editor) return
    if (value !== lastHtml.current) {
      lastHtml.current = value
      editor.commands.setContent(value || '', { emitUpdate: false })
    }
  }, [value, editor])

  return (
    <div className='rounded-xl border border-slate-200 bg-white overflow-hidden focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 transition-all'>
      {editor && (
        <Toolbar
          editor={editor}
          imageOptions={imageOptions}
          uploadType={uploadType}
          onImagesUploaded={onImagesUploaded}
        />
      )}
      <div className='max-h-[520px] overflow-y-auto'>
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
