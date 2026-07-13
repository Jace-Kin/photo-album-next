'use server'

import { revalidatePath } from 'next/cache'

export async function revalidateGallery() {
  revalidatePath('/gallery')
  revalidatePath('/')
}

export async function revalidatePhotos() {
  revalidatePath('/gallery')
  revalidatePath('/')
}

export async function revalidateAll() {
  revalidatePath('/', 'layout')
}
