package com.homelab.web.domain.media;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface MediaRepository extends JpaRepository<Media, Long> {

    Page<Media> findAllByOrderByCreatedAtDescIdDesc(Pageable pageable);
}
