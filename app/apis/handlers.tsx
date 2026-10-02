"use client"

import { UserInfo, get_userdata } from "./users"


export async function handleUserdata() {
  try {
    const userData = await get_userdata()
    if (!userData) throw "Empty data feild"

    const users = {
      name: userData.username,
      email: userData.email,
      avatar: userData.avatar
    }
    return users
  } catch (error) {
    throw error
  }
}
