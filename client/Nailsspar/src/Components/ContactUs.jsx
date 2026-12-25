import React from 'react'
import { FaPhoneAlt, FaEnvelope, FaMapMarkerAlt, FaInstagram, FaFacebook, FaTiktok } from 'react-icons/fa'

const ContactUs = () => {
  return (
    <section id='contact' className='bg-[#FBF3F0] py-20'>
      <div className='mx-auto max-w-6xl px-5'>
        <h2 className='font-display text-3xl text-[#20181C] md:text-4xl'>Find us</h2>
        <div className='mt-10 grid gap-8 text-[#20181C] md:grid-cols-3'>
          <div className='flex items-start gap-4'>
            <FaPhoneAlt className='mt-1 text-[#B8325A]' aria-hidden />
            <div>
              <h3 className='font-bold'>Call or WhatsApp</h3>
              <a href='tel:+254743666719' className='text-lg'>0743 666 719</a>
            </div>
          </div>
          <div className='flex items-start gap-4'>
            <FaEnvelope className='mt-1 text-[#B8325A]' aria-hidden />
            <div>
              <h3 className='font-bold'>Email</h3>
              <a href='mailto:dellaarts@gmail.com' className='text-lg'>dellaarts@gmail.com</a>
            </div>
          </div>
          <div className='flex items-start gap-4'>
            <FaMapMarkerAlt className='mt-1 text-[#B8325A]' aria-hidden />
            <div>
              <h3 className='font-bold'>Studio</h3>
              {/* Replace with your real landmark */}
              <p className='text-lg'>Nairobi, Kenya</p>
            </div>
          </div>
        </div>
        <div className='mt-10 flex gap-5 text-2xl text-[#B8325A]'>
          <a href='#' aria-label='Instagram'><FaInstagram /></a>
          <a href='#' aria-label='Facebook'><FaFacebook /></a>
          <a href='#' aria-label='TikTok'><FaTiktok /></a>
        </div>
      </div>
    </section>
  )
}

export default ContactUs