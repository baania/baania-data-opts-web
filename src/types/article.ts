// Article types — mirror the backend /api/v1/article contract.
// Payload shape: { data: {...}, action_type? } posted to /article/add & /article/update/:id

export interface ArticleImage {
  url?: string
  thumbnail?: string
  title?: string
}

export interface ArticleCategoryRef {
  id?: string
  title_th?: string
  title_en?: string
  slug_th?: string
  slug_en?: string
  parent_id?: string
  level?: number
}

export interface ArticleData {
  title?: string
  alias?: string
  language?: string // 'th' | 'en'
  status?: number // 0 = offline, 1 = online
  body?: string // raw HTML
  data_source?: string
  date_article?: number // epoch SECONDS
  url?: {
    alias_th?: string
    alias_en?: string
  }
  metatag?: {
    keywords?: string
    description?: string
  }
  category?: ArticleCategoryRef[]
  images?: ArticleImage[]
  // Upstream also carries project/files/province/neighbor/recommend arrays
  [key: string]: unknown
}

// A document as returned by the API (list item or full get-by-id)
export interface ArticleDoc {
  _id?: string
  keyId?: string
  data?: ArticleData
  created?: number
  updated?: number
  [key: string]: unknown
}

// Flattened row for the list table
export interface ArticleListRow {
  id: string // _id (used for update/status/delete)
  keyId: string // used to load full doc for edit (/article/id/:keyId)
  title: string
  language: string
  status: number
  image: string
  dateArticle: number
}

// Category option from /article-category/list
export interface ArticleCategoryDoc {
  _id?: string
  id?: string
  title_th?: string
  title_en?: string
  slug_th?: string
  slug_en?: string
  parent_id?: string
  level?: number
  [key: string]: unknown
}

// Payload sent to create/update
export interface ArticlePayload {
  data: ArticleData
  action_type?: string
  image_path_id?: string // YYYYMMDD — โฟลเดอร์วันที่ของรูปบน CDN
}
