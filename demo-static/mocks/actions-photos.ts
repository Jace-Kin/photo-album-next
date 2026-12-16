/* eslint-disable @typescript-eslint/no-explicit-any */
// 静态 demo 的 server-action 替身：只读，不写库、不碰文件系统。
const fail = { success: false, error: '静态 demo 不支持写操作' }

export async function updatePhoto(..._args: any[]): Promise<any> {
  return fail
}

export async function deletePhoto(..._args: any[]): Promise<any> {
  return fail
}

export async function saveAllPhotos(..._args: any[]): Promise<any> {
  return fail
}

export async function setPhotoFavoriteAction(..._args: any[]): Promise<any> {
  return fail
}
