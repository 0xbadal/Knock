import { useState } from "react";

const baseUrl = "http://localhost:3000/api/users";

interface Userdata {
    username?: string;
    email: string;
    password: string;
    confirm_password?: string;
}

export interface UserInfo {
    username: string,
    room: string,
    email: string,
    avatar: string,
    messages: []
}

export async function user_signup(data: Userdata): Promise<Userdata | undefined> {
    try {
        const response = await fetch(`${baseUrl}/signup`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
        });
        
        if (!response.ok) {
            const body = await response.json().catch(() => null);
            throw new Error(`Signup failed (HTTP ${response.status}): ${JSON.stringify(body ?? {})}`);
        }
        return response.json() as Promise<Userdata>;
    } catch (error) {
        console.error('Signup failed:', error);
        throw new Error(`Something went wrong! status: ${error}`);
    }
}

export async function user_login(data: Userdata): Promise<Userdata | undefined> {
    try {
        const response = await fetch(`${baseUrl}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(data)
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return response.json() as Promise<Userdata>;
    } catch (error) {
        console.error('Login failed:', error);
        throw new Error(`Something went wrong! status: ${error}`);
    }
}

export async function get_userdata(): Promise<UserInfo | undefined> {
    try {
        const response = await fetch(`${baseUrl}/userdata`, {
            method: "GET",
            headers: {
                "Content-Type": "application/json"
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return response.json() as Promise<UserInfo>;
    } catch (error) {
        console.error('Get user data request failed:', error);
        throw new Error(`Something went wrong! status: ${error}`);
    }
}

export async function user_logout() {
    try {
        const response = await fetch(`${baseUrl}/logout`, {
            method: "DELETE",
            headers: {
                "Content-Type": "application/json"
            },
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return response.json();
    } catch (error) {
        console.error('Delete failed:', error);
        throw new Error(`Something went wrong! status: ${error}`);
    }
}
