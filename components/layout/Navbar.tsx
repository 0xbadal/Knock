"use client"

import React, { Component } from 'react'
import { EllipsisVertical } from 'lucide-react'
import Link from 'next/link'

export default class Navbar extends Component {
  render() {
    return (
      <div>
        <nav className='nav-bar' >
            <ul>
                <EllipsisVertical />
            </ul>
        </nav>
      </div>
    )
  }
}
