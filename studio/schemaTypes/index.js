import { post } from './post.js'
import { category } from './category.js'
import { book } from './book.js'
import { homePage } from './homePage.js'
import { aboutPage } from './aboutPage.js'
import { siteSettings } from './siteSettings.js'
import { photo } from './photo.js'
import { gallery } from './gallery.js'
import { poem } from './poem.js'

export const schemaTypes = [post, category, book, homePage, aboutPage, siteSettings, photo, gallery, poem]

// Documents that exist exactly once, with these fixed IDs
export const singletonTypes = ['homePage', 'aboutPage', 'siteSettings']
